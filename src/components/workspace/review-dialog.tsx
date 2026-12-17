"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Sparkles, Wand2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { Locale } from "@/lib/i18n/config";

type Suggestion = {
  id: string;
  title: string;
  problem: string;
  explanation: string;
  solution: string;
  benefit: string;
  prompt: string;
};

type Review = { summary: string; score: number | null; suggestions: Suggestion[] };

export function ReviewDialog({
  open,
  onOpenChange,
  projectId,
  locale,
  onApply,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  locale: Locale;
  onApply: (prompt: string) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const ar = locale === "ar";
  const t = {
    title: ar ? "مراجعة تحسين التصميم" : "Design improvement review",
    body: ar ? "حلّل FORMA الموقع واقترح تحسينات. لن يتم تطبيق أي تغيير تلقائيًا." : "FORMA analyzes the site and suggests improvements. Nothing is applied automatically.",
    run: ar ? "ابدأ المراجعة" : "Run review",
    running: ar ? "جارٍ المراجعة..." : "Reviewing...",
    apply: ar ? "ضع الاقتراح في المحرر" : "Put suggestion in editor",
    problem: ar ? "المشكلة" : "Problem",
    solution: ar ? "الحل" : "Solution",
    benefit: ar ? "الفائدة" : "Benefit",
    score: ar ? "النتيجة" : "Score",
    empty: ar ? "لا توجد اقتراحات بعد. شغّل المراجعة." : "No suggestions yet. Run a review.",
  };

  async function run() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/review`, { method: "POST" });
      const data = (await res.json()) as Review & { error?: { message?: string } };
      if (!res.ok) throw new Error(data?.error?.message || "Review failed");
      setReview(data as Review);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Review failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="size-4 text-accent-strong" aria-hidden="true" />
            {t.title}
          </DialogTitle>
          <DialogDescription>{t.body}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Button type="button" variant="accent" onClick={() => void run()} disabled={loading}>
              {loading ? <Loader2 className="size-4 animate-spin" /> : <Wand2 className="size-4" />}
              {loading ? t.running : t.run}
            </Button>
            {review?.score != null ? <Badge variant="outline">{t.score}: {review.score}/100</Badge> : null}
          </div>

          {error ? <p className="flex items-center gap-2 text-[12px] text-danger"><AlertCircle className="size-4" />{error}</p> : null}
          {review?.summary ? <p className="text-[13px] leading-relaxed text-muted">{review.summary}</p> : null}

          {!review && !loading ? <p className="text-[12px] text-muted">{t.empty}</p> : null}

          <div className="space-y-3">
            {review?.suggestions?.map((s) => (
              <div key={s.id} className="rounded-xl border border-line bg-surface p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[13px] font-medium">{s.title}</p>
                    <p className="mt-1 text-[11px] text-muted"><span className="font-medium text-ink/70">{t.problem}:</span> {s.problem}</p>
                    <p className="mt-1 text-[11px] text-muted"><span className="font-medium text-ink/70">{t.solution}:</span> {s.solution}</p>
                    <p className="mt-1 text-[11px] text-muted"><span className="font-medium text-ink/70">{t.benefit}:</span> {s.benefit}</p>
                  </div>
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-accent-strong" aria-hidden="true" />
                </div>
                <div className="mt-3">
                  <Button type="button" size="sm" variant="outline" onClick={() => { onApply(s.prompt); onOpenChange(false); }}>
                    {t.apply}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
