import { requireApiUser } from "@/lib/supabase/auth";
import { apiError, json, readJsonBody, stringField } from "@/lib/api";
import { assertProjectId } from "@/lib/projects/repository";
import { duplicateProject } from "@/lib/projects/service";
import { enforceRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { supabase, user } = await requireApiUser();
    await enforceRateLimit(supabase, {
      key: `duplicate:${user.id}`,
      ...RATE_LIMITS.createProject,
    });
    const { id } = await params;
    const body = await readJsonBody(request);
    const newId = await duplicateProject({
      supabase,
      projectId: assertProjectId(id),
      userId: user.id,
      name: stringField(body, "name", 120),
    });
    return json({ project: { id: newId } }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
