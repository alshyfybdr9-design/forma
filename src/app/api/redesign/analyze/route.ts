import { requireApiUser } from "@/lib/supabase/auth";
import { apiError, json, readJsonBody, stringField } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { enforceRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { fetchPublicPage } from "@/lib/redesign/url";
import { buildRedesignBrief, extractSiteSignals } from "@/lib/redesign/extract";
import { buildRedesignReport, reportToMarkdown } from "@/lib/redesign/report";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const { supabase, user } = await requireApiUser();
    await enforceRateLimit(supabase, {
      key: `redesign-analyze:${user.id}`,
      ...RATE_LIMITS.redesignAnalyze,
    });

    const body = await readJsonBody(request);
    const url = stringField(body, "url", 2000);
    if (!url) {
      throw new AppError("INVALID_INPUT", "Enter a website URL to analyze.", 400);
    }

    const page = await fetchPublicPage(url);
    const signals = extractSiteSignals(page.url, page.html);
    const report = buildRedesignReport(signals);
    const brief = buildRedesignBrief(signals);

    // Lightweight cost/usage trace (no external billing system).
    console.info("[forma] redesign analyze", {
      userId: user.id,
      url: page.url,
      htmlBytes: page.html.length,
      estimatedAiCostUsd: 0,
    });

    return json({
      report,
      reportMarkdown: reportToMarkdown(report),
      brief,
      source: { url: page.url, title: signals.title },
    });
  } catch (error) {
    return apiError(error);
  }
}
