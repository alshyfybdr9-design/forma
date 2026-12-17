import { requireApiUser } from "@/lib/supabase/auth";
import { apiError, json } from "@/lib/api";
import { assertProjectId, getProject } from "@/lib/projects/repository";
import { restoreVersion } from "@/lib/projects/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string; versionId: string }> },
) {
  try {
    const { supabase, user } = await requireApiUser();
    const { id, versionId } = await params;
    const projectId = assertProjectId(id);
    await getProject(supabase, projectId, user.id);
    const versionNumber = await restoreVersion({
      supabase,
      projectId,
      userId: user.id,
      versionId,
    });
    return json({ versionNumber });
  } catch (error) {
    return apiError(error);
  }
}
