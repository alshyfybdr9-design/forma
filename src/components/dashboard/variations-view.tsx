"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ExternalLink, Loader2, Sparkles, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Dictionary } from "@/lib/i18n/dictionaries/ar";
import type { Locale } from "@/lib/i18n/config";

type Project = { id: string; name: string; status: string; isGenerating: boolean };
type CardState = { status: "idle" | "running" | "done" | "error"; message: string; html: string | null };

export function VariationsView({
  locale,
  projects,
}: {
  dict: Dictionary;
  locale: Locale;
  projects: Project[];
}) {
  const [states, setStates] = useState<Record<string, CardState>>(() =>
    Object.fromEntries(projects.map((p) => [p.id, { status: "idle", message: "", html: null }])),
  );
  const started = useRef(false);

  function set(id: string, patch: Partial<CardState>) {
    setStates((s) => ({ ...s, [id]: { ...(s[id] ?? { status: "idle", message: "", html: null }), ...patch } }));
  }

  async function loadPreview(id: string) {
    try {
      const res = await fetch(`/api/projects/${id}/preview?file=index.html`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { html?: string };
      if (data.html) set(id, { html: data.html });
    } catch {}
  }

  async function generate(id: string) {
    set(id, { status: "running", message: locale === "ar" ? "جارٍ التوليد..." : "Generating..." });
    try {
      const res = await fetch(`/api/projects/${id}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!res.ok || !res.body) throw new Error("failed");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let boundary = buffer.indexOf("\n\n");
        while (boundary >= 0) {
          const block = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          const data = block.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim()).join("");
          if (data) {
            try {
              const event = JSON.parse(data) as { type?: string; status?: string; message?: string };
              if (event.type === "status") {
                const msg = event.status === "writing" ? (locale === "ar" ? "جارٍ كتابة الموقع..." : "Writing the website...")
                  : event.status === "saving" ? (locale === "ar" ? "جارٍ الحفظ..." : "Saving...")
                  : (locale === "ar" ? "جارٍ التخطيط..." : "Planning...");
                set(id, { message: msg });
              } else if (event.type === "error") {
                set(id, { status: "error", message: event.message || "Error" });
              } else if (event.type === "done") {
                set(id, { status: "done", message: locale === "ar" ? "جاهز" : "Ready" });
                void loadPreview(id);
              }
            } catch {}
          }
          boundary = buffer.indexOf("\n\n");
        }
      }
      setStates((s) => {
        const cur = s[id];
        if (cur?.status === "running") return { ...s, [id]: { ...cur, status: "done", message: locale === "ar" ? "جاهز" : "Ready" } };
        return s;
      });
      void loadPreview(id);
    } catch {
      set(id, { status: "error", message: locale === "ar" ? "تعذر التوليد" : "Generation failed" });
    }
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    // stagger generation to reduce burst load
    projects.forEach((p, i) => {
      window.setTimeout(() => { void generate(p.id); }, i * 1500);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const title = locale === "ar" ? "٣ اتجاهات تصميم" : "3 design directions";
  const subtitle = locale === "ar"
    ? "يقارن FORMA ثلاثة اتجاهات مختلفة لنفس الفكرة. افتح الاتجاه الذي يعجبك ثم أكمل التعديل عليه بالمحادثة."
    : "FORMA generates three different directions for the same brief. Open the one you like and continue refining it in chat.";
  const openLabel = locale === "ar" ? "افتح وعدّل" : "Open & edit";
  const regen = locale === "ar" ? "إعادة التوليد" : "Regenerate";

  return (
    <div>
      <div className="max-w-3xl">
        <p className="eyebrow"><span className="size-1.5 rounded-full bg-accent-strong" aria-hidden="true" />{locale === "ar" ? "خيارات متعددة" : "Variations"}</p>
        <h1 className="mt-3 text-[clamp(1.8rem,3.6vw,2.75rem)] font-light leading-[1.08] tracking-[-0.03em]">{title}</h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{subtitle}</p>
      </div>

      <div className="mt-8 grid gap-5 xl:grid-cols-3">
        {projects.map((p, index) => {
          const s = states[p.id] ?? { status: "idle", message: "", html: null };
          const label = ["A", "B", "C"][index] ?? String(index + 1);
          return (
            <Card key={p.id} className="overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-[0.14em] text-muted">{locale === "ar" ? `الاتجاه ${label}` : `Direction ${label}`}</p>
                  <h2 className="truncate text-[13px] font-medium">{p.name}</h2>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button type="button" size="iconSm" variant="ghost" onClick={() => void generate(p.id)} aria-label={regen} title={regen} disabled={s.status === "running"}>
                    {s.status === "running" ? <Loader2 className="size-3.5 animate-spin" /> : <Wand2 className="size-3.5" />}
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/dashboard/projects/${p.id}`}><ExternalLink className="size-3.5" />{openLabel}</Link>
                  </Button>
                </div>
              </div>
              <div className="bg-[#ecebe6] p-3">
                <div className="overflow-hidden rounded-xl border border-line bg-white shadow-sm">
                  <div className="flex h-8 items-center gap-1.5 border-b border-line bg-surface/80 px-3">
                    <span className="size-2 rounded-full bg-black/10" /><span className="size-2 rounded-full bg-black/10" /><span className="size-2 rounded-full bg-black/10" />
                    <span className="ms-2 text-[9px] text-muted">{s.message || (locale === "ar" ? "بانتظار التوليد" : "Waiting")}</span>
                  </div>
                  <div className="relative aspect-[4/5] bg-white">
                    {s.html ? (
                      <iframe title={p.name} srcDoc={s.html} className="h-full w-full" sandbox="allow-scripts allow-same-origin" />
                    ) : (
                      <div className="grid h-full place-items-center p-6 text-center">
                        <div>
                          <span className="mx-auto grid size-10 place-items-center rounded-full bg-accent-soft text-accent-ink">
                            {s.status === "running" ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                          </span>
                          <p className="mt-3 text-[12px] text-muted">{s.message || (locale === "ar" ? "سيبدأ التوليد تلقائيًا" : "Generation will start automatically")}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
