import { requireApiUser } from "@/lib/supabase/auth";
import { apiError, json, readJsonBody, stringField } from "@/lib/api";
import { createProject } from "@/lib/projects/service";
import { listProjects } from "@/lib/projects/repository";
import { enforceRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { AppError } from "@/lib/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { supabase, user } = await requireApiUser();
    const projects = await listProjects(supabase, user.id);
    return json({
      projects: projects.map((project) => ({
        id: project.id,
        name: project.name,
        status: project.status,
        slug: project.slug,
        updatedAt: project.updated_at,
      })),
    });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const { supabase, user } = await requireApiUser();
    await enforceRateLimit(supabase, {
      key: `create:${user.id}`,
      ...RATE_LIMITS.createProject,
    });

    const body = await readJsonBody(request);
    const prompt = stringField(body, "prompt", 2000);
    if (!prompt || prompt.length < 8) {
      throw new AppError(
        "INVALID_INPUT",
        "Describe your website in 8 to 2000 characters.",
        400,
      );
    }

    const project = await createProject({
      supabase,
      userId: user.id,
      name: stringField(body, "name", 120),
      prompt,
      useBrand: body.useBrand !== false,
    });

    return json(
      { project: { id: project.id, name: project.name } },
      { status: 201 },
    );
  } catch (error) {
    return apiError(error);
  }
}
