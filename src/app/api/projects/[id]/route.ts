import { requireApiUser } from "@/lib/supabase/auth";
import { apiError, json, readJsonBody, stringField } from "@/lib/api";
import {
  deleteProject,
  updateProjectDetails,
} from "@/lib/projects/service";
import { assertProjectId, loadProjectBundle } from "@/lib/projects/repository";
import { AppError } from "@/lib/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { supabase, user } = await requireApiUser();
    const { id } = await params;
    const bundle = await loadProjectBundle(supabase, assertProjectId(id), user.id);
    return json({
      project: bundle.project,
      publication: bundle.publication,
      versions: bundle.versions.map((version) => ({
        id: version.id,
        versionNumber: version.version_number,
        label: version.label,
        summary: version.summary,
        createdAt: version.created_at,
      })),
      hasFiles: Object.keys(bundle.files).length > 0,
      messages: bundle.messages
        .filter((message) => message.role === "user" || message.role === "assistant")
        .map((message) => ({
          id: message.id,
          role: message.role,
          content: message.content,
          createdAt: message.created_at,
        })),
    });
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { supabase, user } = await requireApiUser();
    const { id } = await params;
    const projectId = assertProjectId(id);
    const body = await readJsonBody(request);

    const name = stringField(body, "name", 160);
    let description: string | null | undefined;
    if ("description" in body) {
      if (typeof body.description !== "string" && body.description !== null) {
        throw new AppError("INVALID_INPUT", "Invalid description.", 400);
      }
      description = typeof body.description === "string" ? body.description : null;
    }

    if (!name && description === undefined) {
      throw new AppError("INVALID_INPUT", "Nothing to update.", 400);
    }

    const project = await updateProjectDetails({
      supabase,
      projectId,
      userId: user.id,
      name,
      description,
    });
    return json({ project });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { supabase, user } = await requireApiUser();
    const { id } = await params;
    await deleteProject({
      supabase,
      projectId: assertProjectId(id),
      userId: user.id,
    });
    return json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
