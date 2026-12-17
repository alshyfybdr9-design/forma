import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/errors";
import { filesFromSnapshot } from "@/lib/files/validate";
import { getAppUrl } from "@/lib/env";
import type { Database, ProjectPublicationRow, ProjectRow, ProjectVersionRow } from "@/lib/supabase/types";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getProject } from "@/lib/projects/repository";
import { isValidSlug, normalizeSlugInput, slugify } from "./slug";

type Client = SupabaseClient<Database>;

export type PublishResult = {
  publication: ProjectPublicationRow;
  project: ProjectRow;
};

export async function publishProject(input: {
  supabase: Client;
  projectId: string;
  userId: string;
  slug?: string;
}): Promise<PublishResult> {
  const project = await getProject(input.supabase, input.projectId, input.userId);

  const { data: versions, error: versionError } = await input.supabase
    .from("project_versions")
    .select("*")
    .eq("project_id", input.projectId)
    .order("version_number", { ascending: false })
    .limit(1);
  if (versionError) {
    throw new AppError("PUBLISH_FAILED", "Could not read the latest version.", 500);
  }
  const version = versions?.[0] as ProjectVersionRow | undefined;
  if (!version) {
    throw new AppError(
      "PUBLISH_FAILED",
      "Build the website before publishing it.",
      400,
    );
  }

  const { data: existing, error: existingError } = await input.supabase
    .from("project_publications")
    .select("*")
    .eq("project_id", input.projectId)
    .maybeSingle();
  if (existingError) {
    throw new AppError("PUBLISH_FAILED", "Could not read publishing status.", 500);
  }

  const candidate = normalizeSlugInput(input.slug ?? existing?.slug ?? slugify(project.name));
  if (!isValidSlug(candidate)) {
    throw new AppError(
      "INVALID_INPUT",
      "Links need 3 to 48 lowercase letters, numbers, or hyphens.",
      400,
    );
  }

  const url = `${getAppUrl()}/s/${candidate}`;
  const payload = {
    version_id: version.id,
    slug: candidate,
    status: "published" as const,
    provider: "forma",
    url,
    published_at: new Date().toISOString(),
  };

  let publication: ProjectPublicationRow;
  if (existing) {
    const { data, error } = await input.supabase
      .from("project_publications")
      .update(payload)
      .eq("id", existing.id)
      .select("*")
      .single();
    if (error || !data) {
      if (error?.code === "23505") {
        throw new AppError("SLUG_TAKEN", "That link is already taken.", 409);
      }
      throw new AppError("PUBLISH_FAILED", "Publishing failed. Please try again.", 500);
    }
    publication = data;
  } else {
    const { data, error } = await input.supabase
      .from("project_publications")
      .insert({ ...payload, project_id: input.projectId })
      .select("*")
      .single();
    if (error || !data) {
      if (error?.code === "23505") {
        throw new AppError("SLUG_TAKEN", "That link is already taken.", 409);
      }
      throw new AppError("PUBLISH_FAILED", "Publishing failed. Please try again.", 500);
    }
    publication = data;
  }

  const { data: updated, error: projectError } = await input.supabase
    .from("projects")
    .update({ status: "published", slug: candidate })
    .eq("id", input.projectId)
    .eq("user_id", input.userId)
    .select("*")
    .single();
  if (projectError) {
    if (projectError.code === "23505") {
      throw new AppError("SLUG_TAKEN", "That link is already taken.", 409);
    }
    throw new AppError("PUBLISH_FAILED", "Publishing failed. Please try again.", 500);
  }

  return { publication, project: updated };
}

export async function unpublishProject(input: {
  supabase: Client;
  projectId: string;
  userId: string;
}): Promise<void> {
  await getProject(input.supabase, input.projectId, input.userId);
  const { error } = await input.supabase
    .from("project_publications")
    .update({ status: "unpublished" })
    .eq("project_id", input.projectId);
  if (error) {
    throw new AppError("PUBLISH_FAILED", "Could not unpublish the website.", 500);
  }
  await input.supabase
    .from("projects")
    .update({ status: "draft" })
    .eq("id", input.projectId)
    .eq("user_id", input.userId);
}

export type PublishedSite = {
  publication: ProjectPublicationRow;
  files: Record<string, string>;
  version: ProjectVersionRow;
};

/**
 * Public snapshot reader. Uses the service role because anon users cannot read
 * project tables; only published versions are returned.
 */
export async function readPublishedSite(slug: string): Promise<PublishedSite | null> {
  if (!isValidSlug(slug)) return null;
  const admin = createSupabaseAdminClient();
  const { data: publication, error } = await admin
    .from("project_publications")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error) {
    throw new AppError("PUBLISH_FAILED", "Could not load the published site.", 500);
  }
  if (!publication) return null;

  const { data: version, error: versionError } = await admin
    .from("project_versions")
    .select("*")
    .eq("id", publication.version_id)
    .maybeSingle();
  if (versionError || !version) {
    return null;
  }

  const validated = filesFromSnapshot(version.snapshot);
  return {
    publication,
    files: validated.map,
    version,
  };
}
