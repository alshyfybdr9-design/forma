import { requireApiUser } from "@/lib/supabase/auth";
import { apiError } from "@/lib/api";
import { getProject, getProjectFiles, assertProjectId } from "@/lib/projects/repository";
import { createSiteZip } from "@/lib/zip";
import { slugify } from "@/lib/publish/slug";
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
    const projectId = assertProjectId(id);
    const project = await getProject(supabase, projectId, user.id);
    const files = await getProjectFiles(supabase, projectId);
    if (Object.keys(files).length === 0) {
      throw new AppError("EXPORT_EMPTY", "There are no files to export yet.", 404);
    }

    const archive = await createSiteZip(files, project.name);
    const filename = `forma-${slugify(project.name)}.zip`;
    return new Response(Buffer.from(archive), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String(archive.byteLength),
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return apiError(error);
  }
}
