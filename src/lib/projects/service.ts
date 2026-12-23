import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/errors";
import { filesFromSnapshot } from "@/lib/files/validate";
import type { SiteFile } from "@/lib/files/types";
import type { Database, ProjectRow } from "@/lib/supabase/types";
import {
  composeOnboardingPrompt,
  deriveOnboardingProjectName,
  describeOnboarding,
  formatOnboardingUserMessage,
  onboardingSchema,
  type OnboardingInput,
} from "@/lib/onboarding";
import {
  getConversation,
  getProject,
  getVersion,
  insertMessage,
} from "./repository";

type Client = SupabaseClient<Database>;

export function deriveProjectName(prompt: string): string {
  const firstLine = prompt
    .replace(/\s+/g, " ")
    .replace(/^(create|build|make|design|أنشئ|انشئ|اصنع|صمم)\s+/i, "")
    .trim();
  const name = firstLine.slice(0, 58).trim();
  return name.length >= 2 ? name : "Untitled website";
}

export function normalizeProjectName(value: string): string {
  const name = value.replace(/\s+/g, " ").trim();
  if (name.length < 1 || name.length > 120) {
    throw new AppError("INVALID_INPUT", "Project names must be between 1 and 120 characters.", 400);
  }
  return name;
}

function mapProjectError(error: { message?: string; code?: string }): AppError {
  const message = error.message ?? "";
  if (message.includes("PROJECT_LIMIT_REACHED")) {
    return new AppError(
      "PROJECT_LIMIT_REACHED",
      "You reached the maximum number of projects on your plan.",
      403,
    );
  }
  if (error.code === "23505") {
    return new AppError("SLUG_TAKEN", "That link is already taken.", 409);
  }
  return new AppError("PROJECTS_FAILED", "Could not complete the project operation.", 500);
}

export async function createProject(input: {
  supabase: Client;
  userId: string;
  name?: string;
  prompt?: string;
  onboarding?: OnboardingInput;
  useBrand?: boolean;
}): Promise<ProjectRow> {
  let prompt: string;
  let defaultName: string;
  let description: string;
  let messageContent: string;
  let onboardingMetadata: Record<string, unknown> | null = null;

  if (input.onboarding !== undefined) {
    const parsed = onboardingSchema.safeParse(input.onboarding);
    if (!parsed.success) {
      throw new AppError(
        "INVALID_INPUT",
        "Please check the onboarding answers and try again.",
        400,
        {
          fields: parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
      );
    }
    const onboarding = parsed.data;
    prompt = composeOnboardingPrompt(onboarding);
    defaultName = deriveOnboardingProjectName(onboarding);
    description = describeOnboarding(onboarding);
    messageContent = formatOnboardingUserMessage(onboarding);
    onboardingMetadata = {
      kind: "onboarding",
      useBrand: input.useBrand !== false,
      onboarding,
      prompt,
    };
  } else {
    prompt = (input.prompt ?? "").trim();
    defaultName = deriveProjectName(prompt);
    description = prompt.slice(0, 500);
    messageContent = prompt;
  }

  if (prompt.length < 8 || prompt.length > 2000) {
    throw new AppError(
      "INVALID_INPUT",
      "Describe your website in 8 to 2000 characters.",
      400,
    );
  }

  const name = input.name?.trim()
    ? normalizeProjectName(input.name)
    : normalizeProjectName(defaultName);

  const { data: project, error } = await input.supabase
    .from("projects")
    .insert({
      user_id: input.userId,
      name,
      description,
      status: "draft",
    })
    .select("*")
    .single();

  if (error || !project) throw mapProjectError(error ?? {});

  const conversation = await getConversation(input.supabase, project.id);
  if (conversation) {
    await insertMessage(input.supabase, {
      conversationId: conversation.id,
      role: "user",
      content: messageContent,
      metadata: onboardingMetadata ?? {
        kind: "initial",
        useBrand: input.useBrand !== false,
      },
    });
  }

  return project;
}

export async function updateProjectDetails(input: {
  supabase: Client;
  projectId: string;
  userId: string;
  name?: string;
  description?: string | null;
}): Promise<ProjectRow> {
  const updates: Database["public"]["Tables"]["projects"]["Update"] = {};
  if (input.name !== undefined) updates.name = normalizeProjectName(input.name);
  if (input.description !== undefined) {
    const description = input.description?.trim() ?? "";
    if (description.length > 2000) {
      throw new AppError("INVALID_INPUT", "The description is too long.", 400);
    }
    updates.description = description || null;
  }
  if (Object.keys(updates).length === 0) {
    return getProject(input.supabase, input.projectId, input.userId);
  }

  const { data, error } = await input.supabase
    .from("projects")
    .update(updates)
    .eq("id", input.projectId)
    .eq("user_id", input.userId)
    .select("*")
    .maybeSingle();
  if (error) throw mapProjectError(error);
  if (!data) throw new AppError("PROJECT_NOT_FOUND", "The project was not found.", 404);
  return data;
}

export async function deleteProject(input: {
  supabase: Client;
  projectId: string;
  userId: string;
}): Promise<void> {
  const { error } = await input.supabase
    .from("projects")
    .delete()
    .eq("id", input.projectId)
    .eq("user_id", input.userId);
  if (error) throw new AppError("PROJECTS_FAILED", "Could not delete the project.", 500);
}

export async function duplicateProject(input: {
  supabase: Client;
  projectId: string;
  userId: string;
  name?: string;
}): Promise<string> {
  const source = await getProject(input.supabase, input.projectId, input.userId);
  const { data, error } = await input.supabase.rpc("duplicate_project", {
    p_project_id: input.projectId,
    p_name: input.name?.trim() || `${source.name} (copy)`,
  });
  if (error) throw mapProjectError(error);
  if (typeof data !== "string") {
    throw new AppError("PROJECTS_FAILED", "Could not duplicate the project.", 500);
  }
  return data;
}

export async function commitProjectFiles(input: {
  supabase: Client;
  projectId: string;
  upserts: SiteFile[];
  deletes: string[];
  label: string;
  summary: string;
  metadata?: Record<string, unknown>;
}): Promise<number> {
  const upserts = input.upserts.map((file) => ({
    file_path: file.path,
    file_content: file.content,
  }));
  const { data, error } = await input.supabase.rpc("commit_project_files", {
    p_project_id: input.projectId,
    p_upserts: upserts as unknown as Database["public"]["Tables"]["project_versions"]["Row"]["snapshot"],
    p_deletes: input.deletes,
    p_label: input.label.slice(0, 120),
    p_summary: input.summary.slice(0, 500),
    p_metadata: (input.metadata ?? {}) as Database["public"]["Tables"]["project_versions"]["Row"]["snapshot"],
  });
  if (error) {
    console.error("[forma] commit_project_files failed", error.message);
    throw new AppError("SAVE_FAILED", "Could not save the website version.", 500);
  }
  const payload = data as unknown as { version_number?: number } | null;
  if (!payload || typeof payload.version_number !== "number") {
    throw new AppError("SAVE_FAILED", "Could not save the website version.", 500);
  }
  return payload.version_number;
}

export async function restoreVersion(input: {
  supabase: Client;
  projectId: string;
  userId: string;
  versionId: string;
}): Promise<number> {
  const version = await getVersion(input.supabase, input.projectId, input.versionId);
  const restored = filesFromSnapshot(version.snapshot);
  const current = await input.supabase
    .from("project_files")
    .select("file_path")
    .eq("project_id", input.projectId);
  const currentPaths = new Set((current.data ?? []).map((file) => file.file_path));
  const deletes = Array.from(currentPaths).filter((path) => !(path in restored.map));

  return commitProjectFiles({
    supabase: input.supabase,
    projectId: input.projectId,
    upserts: restored.files,
    deletes,
    label: `Restored version ${version.version_number}`,
    summary: `Restored the website to version ${version.version_number}.`,
    metadata: { kind: "restore", restoredVersion: version.version_number },
  });
}
