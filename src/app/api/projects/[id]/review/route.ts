import { requireApiUser } from "@/lib/supabase/auth";
import { apiError, json } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { assertProjectId, getProject, getProjectFiles } from "@/lib/projects/repository";
import { enforceRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { requireGeminiConfig, getAIProviderId } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

type Suggestion = {
  id: string;
  title: string;
  problem: string;
  explanation: string;
  solution: string;
  benefit: string;
  prompt: string;
};

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  try { return JSON.parse(trimmed); } catch {}
  const m = trimmed.match(/\{[\s\S]*\}/);
  if (m) return JSON.parse(m[0]);
  throw new Error("No JSON");
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { supabase, user } = await requireApiUser();
    const { id } = await params;
    const projectId = assertProjectId(id);
    await getProject(supabase, projectId, user.id);
    await enforceRateLimit(supabase, { key: `review:${user.id}`, ...RATE_LIMITS.chat });

    const files = await getProjectFiles(supabase, projectId);
    const entries = Object.entries(files).slice(0, 8);
    if (entries.length === 0) {
      throw new AppError("PREVIEW_EMPTY", "Generate the website first.", 400);
    }

    const provider = getAIProviderId();
    if (provider !== "gemini") {
      throw new AppError("AI_NOT_CONFIGURED", "Design review currently requires Gemini.", 400);
    }
    const { apiKey, model } = requireGeminiConfig();

    const context = entries
      .map(([path, content]) => `FILE: ${path}\n${content.slice(0, 12000)}`)
      .join("\n\n---\n\n");

    const system = `You are a senior web design reviewer. Return ONLY valid JSON. No markdown fences.`;
    const userPrompt = `Review this static website and return JSON with this shape:
{"summary":"short summary","score":0-100,"suggestions":[{"id":"s1","title":"","problem":"","explanation":"","solution":"","benefit":"","prompt":"an instruction to apply this fix in the website editor"}]}
Focus on: visual hierarchy, contrast, spacing, mobile layout, CTAs, typography consistency, repetitive components, accessibility, and trust.
Give 4-6 practical suggestions. The "prompt" must be actionable for an AI website editor.
Website files:
${context}`;

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 4096, responseMimeType: "application/json" },
      }),
    });
    const raw = (await response.json().catch(() => null)) as { error?: { message?: string }; candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> } | null;
    if (!response.ok) {
      console.error("[forma] review error", response.status, raw?.error?.message);
      throw new AppError("AI_FAILED", "Could not review the website right now.", 502);
    }
    const text = raw?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
    let parsed: Record<string, unknown>;
    try { parsed = extractJson(text) as Record<string, unknown>; } catch {
      throw new AppError("AI_INVALID_OUTPUT", "The review result was not readable. Try again.", 502);
    }
    const rawSuggestions = Array.isArray(parsed.suggestions) ? parsed.suggestions : [];
    const suggestions: Suggestion[] = rawSuggestions.slice(0, 8).map((item: unknown, i: number) => {
      const s = (item ?? {}) as Record<string, unknown>;
      return {
          id: String(s?.id || `s${i + 1}`),
          title: String(s?.title || "Suggestion").slice(0, 120),
          problem: String(s?.problem || "").slice(0, 300),
          explanation: String(s?.explanation || "").slice(0, 500),
          solution: String(s?.solution || "").slice(0, 500),
          benefit: String(s?.benefit || "").slice(0, 300),
          prompt: String(s.prompt || s.solution || s.title || "").slice(0, 800),
        };
      });

    return json({
      summary: String(parsed.summary || "").slice(0, 800),
      score: typeof parsed.score === "number" ? parsed.score : null,
      suggestions,
    });
  } catch (error) {
    return apiError(error);
  }
}
