import { requireApiUser } from "@/lib/supabase/auth";
import { apiError, json, readJsonBody, stringField } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { createProject } from "@/lib/projects/service";
import { enforceRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DIRECTIONS = [
  {
    key: "A",
    label: "Minimal luxury",
    instruction:
      "Design direction A: Minimal luxury. Use generous whitespace, refined typography, calm premium palette, elegant spacing, and a restrained layout.",
  },
  {
    key: "B",
    label: "Modern editorial",
    instruction:
      "Design direction B: Modern editorial. Use bold typographic hierarchy, magazine-like sections, strong grid rhythm, expressive but controlled composition.",
  },
  {
    key: "C",
    label: "Dark premium",
    instruction:
      "Design direction C: Dark premium. Use a dark sophisticated palette, high-contrast typography, cinematic hero, polished accents, and premium depth without gimmicks.",
  },
] as const;

export async function POST(request: Request) {
  try {
    const { supabase, user } = await requireApiUser();
    await enforceRateLimit(supabase, {
      key: `variations:${user.id}`,
      ...RATE_LIMITS.redesignGenerate,
    });

    const body = await readJsonBody(request);
    const prompt = stringField(body, "prompt", 2000);
    const name = stringField(body, "name", 120);
    const useBrand = body.useBrand !== false;
    if (!prompt || prompt.length < 8) {
      throw new AppError("INVALID_INPUT", "Describe your website in 8 to 2000 characters.", 400);
    }

    const base = name?.trim() || "Website";
    const projects = [] as Array<{ id: string; name: string; direction: string; label: string }>;
    for (const dir of DIRECTIONS) {
      const fullPrompt = [
        prompt.trim(),
        "",
        dir.instruction,
        "Keep the same business/content intent as the brief, but make this direction visually distinct in layout, typography, palette, and component arrangement.",
      ].join("\n");
      const project = await createProject({
        supabase,
        userId: user.id,
        name: `${base} — ${dir.key}`.slice(0, 120),
        prompt: fullPrompt,
        useBrand,
      });
      projects.push({ id: project.id, name: project.name, direction: dir.key, label: dir.label });
    }

    console.info("[forma] variations created", { userId: user.id, count: projects.length });
    return json({ projects }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
