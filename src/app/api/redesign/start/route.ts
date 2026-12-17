import { requireApiUser } from "@/lib/supabase/auth";
import { apiError, json, readJsonBody, stringField } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { enforceRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { fetchPublicPage } from "@/lib/redesign/url";
import { buildRedesignBrief, extractSiteSignals } from "@/lib/redesign/extract";
import { buildRedesignReport, reportToMarkdown } from "@/lib/redesign/report";
import { buildRedesignPrompt } from "@/lib/redesign/prompt";
import { createProject } from "@/lib/projects/service";
import { getConversation } from "@/lib/projects/repository";
import { insertMessage } from "@/lib/projects/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const { supabase, user } = await requireApiUser();
    await enforceRateLimit(supabase, {
      key: `redesign-start:${user.id}`,
      ...RATE_LIMITS.redesignGenerate,
    });

    const body = await readJsonBody(request);
    const url = stringField(body, "url", 2000);
    const notes = stringField(body, "notes", 1200);
    const useBrand = body.useBrand !== false;
    if (!url) {
      throw new AppError("INVALID_INPUT", "Enter a website URL to redesign.", 400);
    }

    const page = await fetchPublicPage(url);
    const signals = extractSiteSignals(page.url, page.html);
    const report = buildRedesignReport(signals);
    const brief = buildRedesignBrief(signals);
    const prompt = buildRedesignPrompt({ url: page.url, brief, report, notes });

    const name = signals.title
      ? `Redesign: ${signals.title}`.slice(0, 120)
      : "Website Redesign";

    const project = await createProject({
      supabase,
      userId: user.id,
      name,
      prompt,
      useBrand,
    });

    const conversation = await getConversation(supabase, project.id);
    if (conversation) {
      await insertMessage(supabase, {
        conversationId: conversation.id,
        role: "assistant",
        content: reportToMarkdown(report),
        metadata: {
          kind: "analysis",
          sourceUrl: page.url,
          estimatedAiCostUsd: 0,
        },
      });
    }

    console.info("[forma] redesign started", {
      userId: user.id,
      projectId: project.id,
      url: page.url,
      htmlBytes: page.html.length,
    });

    return json({ project: { id: project.id, name: project.name }, report });
  } catch (error) {
    return apiError(error);
  }
}
