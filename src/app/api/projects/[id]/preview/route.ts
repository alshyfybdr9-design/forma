import { requireApiUser } from "@/lib/supabase/auth";
import { apiError, json } from "@/lib/api";
import { getProject, getProjectFiles, assertProjectId } from "@/lib/projects/repository";
import { buildPageHtml } from "@/lib/preview/build";
import { AppError } from "@/lib/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { supabase, user } = await requireApiUser();
    const { id } = await params;
    const projectId = assertProjectId(id);
    await getProject(supabase, projectId, user.id);
    const files = await getProjectFiles(supabase, projectId);
    if (Object.keys(files).length === 0) {
      throw new AppError("PREVIEW_EMPTY", "This project has no files yet.", 404);
    }

    const url = new URL(request.url);
    const entry = url.searchParams.get("file") ?? "index.html";
    const built = buildPageHtml(files, entry);
    return json({
      html: built.html,
      entry: built.entry,
      pages: built.pages,
      fileCount: Object.keys(files).length,
    });
  } catch (error) {
    return apiError(error);
  }
}
