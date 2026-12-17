import { requireApiUser } from "@/lib/supabase/auth";
import { apiError, json, readJsonBody, stringField } from "@/lib/api";
import { assertProjectId } from "@/lib/projects/repository";
import { publishProject, unpublishProject } from "@/lib/publish/service";
import { enforceRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { supabase, user } = await requireApiUser();
    const { id } = await params;
    const projectId = assertProjectId(id);
    await enforceRateLimit(supabase, {
      key: `publish:${user.id}`,
      ...RATE_LIMITS.publish,
    });
    const body = await readJsonBody(request);
    const result = await publishProject({
      supabase,
      projectId,
      userId: user.id,
      slug: stringField(body, "slug", 48),
    });
    return json({
      publication: result.publication,
      project: result.project,
    });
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
    await unpublishProject({
      supabase,
      projectId: assertProjectId(id),
      userId: user.id,
    });
    return json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
