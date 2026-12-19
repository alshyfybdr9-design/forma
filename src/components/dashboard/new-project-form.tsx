"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Globe,
  ImageUp,
  Loader2,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ClientApiError, parseApiError } from "@/lib/client-api";
import { formatNumber } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n/dictionaries/ar";
import type { Locale } from "@/lib/i18n/config";
import { interpolate } from "@/lib/i18n/interpolate";

type CreatedProject = { project: { id: string; name: string } };
type Mode = "describe" | "redesign" | "screenshot";
type ScreenshotStyle = "close" | "inspired" | "improve";
type PickedImage = { name: string; dataUrl: string; mimeType: string; size: number };

const MAX_IMAGES = 4;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function NewProjectForm({
  dict,
  locale,
  credits,
  cost,
  atLimit,
  limit,
  aiConfigured,
}: {
  dict: Dictionary;
  locale: Locale;
  credits: number;
  cost: number;
  atLimit: boolean;
  limit: number;
  aiConfigured: boolean;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<Mode>("describe");
  const [prompt, setPrompt] = useState("");
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [style, setStyle] = useState<ScreenshotStyle>("improve");
  const [images, setImages] = useState<PickedImage[]>([]);
  const [report, setReport] = useState<string | null>(null);
  const [useBrand, setUseBrand] = useState(true);
  const [threeVariations, setThreeVariations] = useState(false);
  const [pending, setPending] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function localizedError(caught: unknown): string {
    if (caught instanceof ClientApiError) {
      const messages = dict.errors as Record<string, string>;
      return messages[caught.code] ?? caught.message;
    }
    return dict.common.unexpectedError;
  }

  async function handleDescribe(e: React.FormEvent) {
    e.preventDefault();
    if (pending || atLimit) return;
    setError(null);
    setPending(true);
    try {
      if (threeVariations) {
        const response = await fetch("/api/projects/variations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt, name: name || undefined, useBrand }),
        });
        if (!response.ok) throw await parseApiError(response);
        const data = (await response.json()) as { projects: Array<{ id: string }> };
        const ids = data.projects.map((p) => p.id).join(",");
        router.push(`/dashboard/variations?ids=${encodeURIComponent(ids)}`);
        router.refresh();
        return;
      }
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, name: name || undefined, useBrand }),
      });
      if (!response.ok) throw await parseApiError(response);
      const data = (await response.json()) as CreatedProject;
      router.push(`/dashboard/projects/${data.project.id}?start=1`);
      router.refresh();
    } catch (caught) {
      setError(localizedError(caught));
      setPending(false);
    }
  }

  async function handleAnalyze() {
    if (analyzing || !url.trim()) return;
    setError(null);
    setAnalyzing(true);
    setReport(null);
    try {
      const response = await fetch("/api/redesign/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      if (!response.ok) throw await parseApiError(response);
      const data = (await response.json()) as { reportMarkdown: string };
      setReport(data.reportMarkdown);
    } catch (caught) {
      setError(localizedError(caught));
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleRedesign(e: React.FormEvent) {
    e.preventDefault();
    if (pending || atLimit || !url.trim()) return;
    setError(null);
    setPending(true);
    try {
      const response = await fetch("/api/redesign/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, notes: notes || undefined, useBrand }),
      });
      if (!response.ok) throw await parseApiError(response);
      const data = (await response.json()) as CreatedProject & { report?: { summary?: string } };
      router.push(`/dashboard/projects/${data.project.id}?start=1`);
      router.refresh();
    } catch (caught) {
      setError(localizedError(caught));
      setPending(false);
    }
  }

  async function onPickFiles(fileList: FileList | null) {
    if (!fileList) return;
    const next: PickedImage[] = [...images];
    for (const file of Array.from(fileList)) {
      if (next.length >= MAX_IMAGES) break;
      if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
        setError(dict.errors.INVALID_INPUT ?? "Only PNG, JPG, and WebP screenshots are supported.");
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setError(dict.errors.INVALID_INPUT ?? "Each screenshot must be 5 MB or smaller.");
        continue;
      }
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ""));
        reader.onerror = () => reject(new Error("read failed"));
        reader.readAsDataURL(file);
      }).catch(() => null);
      if (!dataUrl) continue;
      next.push({ name: file.name, dataUrl, mimeType: file.type, size: file.size });
    }
    setImages(next.slice(0, MAX_IMAGES));
    if (fileRef.current) fileRef.current.value = "";
  }

  async function handleScreenshot(e: React.FormEvent) {
    e.preventDefault();
    if (pending || atLimit || images.length === 0) return;
    setError(null);
    setPending(true);
    try {
      const response = await fetch("/api/projects/from-screenshots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name || undefined,
          notes: notes || undefined,
          style,
          useBrand,
          images: images.map((img) => ({ name: img.name, dataUrl: img.dataUrl })),
        }),
      });
      if (!response.ok) throw await parseApiError(response);
      const data = (await response.json()) as CreatedProject;
      router.push(`/dashboard/projects/${data.project.id}?start=1`);
      router.refresh();
    } catch (caught) {
      setError(localizedError(caught));
      setPending(false);
    }
  }

  const BackArrow = locale === "ar" ? ArrowRight : ArrowLeft;
  const canSubmitDescribe = prompt.trim().length >= 8 && !pending && !atLimit;
  const canSubmitRedesign = url.trim().length >= 8 && !pending && !atLimit;
  const canSubmitScreenshot = images.length > 0 && !pending && !atLimit;

  const tabClass = (active: boolean) =>
    `inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[12px] font-medium transition-colors ${
      active ? "bg-accent text-white shadow-[0_8px_18px_-10px_rgba(91,75,255,.8)]" : "border border-line bg-white text-muted hover:bg-accent-soft/50 hover:text-ink"
    }`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={tabClass(mode === "describe")} onClick={() => setMode("describe")}>
          <Sparkles className="size-3.5" aria-hidden="true" />
          {dict.dashboard.modeDescribe}
        </button>
        <button type="button" className={tabClass(mode === "redesign")} onClick={() => setMode("redesign")}>
          <Globe className="size-3.5" aria-hidden="true" />
          {dict.dashboard.modeRedesign}
        </button>
        <button type="button" className={tabClass(mode === "screenshot")} onClick={() => setMode("screenshot")}>
          <ImageUp className="size-3.5" aria-hidden="true" />
          {dict.dashboard.modeScreenshot}
        </button>
      </div>

      {error ? (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-danger/20 bg-danger-soft/60 px-4 py-3 text-[12.5px] leading-relaxed text-danger">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>{error}</p>
        </div>
      ) : null}

      {atLimit ? (
        <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[12.5px] leading-relaxed text-muted">
            {interpolate(dict.dashboard.limitReachedInline, { limit })}
          </p>
          <Button asChild variant="accent" size="sm">
            <Link href="/dashboard/settings#plan">{dict.dashboard.managePlan}</Link>
          </Button>
        </div>
      ) : null}

      {mode === "describe" ? (
        <form onSubmit={handleDescribe} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="prompt" className="sr-only">{dict.dashboard.createTitle}</Label>
            <Textarea id="prompt" required minLength={8} maxLength={2000} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder={dict.dashboard.createPlaceholder} rows={7} disabled={pending} className="rounded-2xl p-4 text-[13.5px] leading-relaxed" />
            <div className="flex items-center justify-between gap-3 px-1">
              <p className="text-[11px] text-muted">{dict.dashboard.createHint}</p>
              <span className={`text-[11px] tabular-nums ${prompt.length > 1800 ? "text-danger" : "text-muted"}`}>{formatNumber(prompt.length, locale)} / {formatNumber(2000, locale)}</span>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="project-name">{dict.dashboard.createName}</Label>
            <Input id="project-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder={dict.dashboard.createNamePlaceholder} disabled={pending} />
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            <p className="me-1 w-full text-[11px] text-muted">{dict.dashboard.createExamplesLabel}</p>
            {dict.landing.examplePrompts.map((example) => (
              <button key={example} type="button" onClick={() => setPrompt(example)} className="rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] text-muted transition-colors hover:border-ink/25 hover:text-ink">
                {example}
              </button>
            ))}
          </div>
          <SubmitRow dict={dict} locale={locale} credits={credits} cost={cost} pending={pending} canSubmit={canSubmitDescribe} label={dict.dashboard.createCta} pendingLabel={dict.dashboard.creating} BackArrow={BackArrow} />
        </form>
      ) : null}

      {mode === "redesign" ? (
        <form onSubmit={handleRedesign} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="redesign-url">{dict.dashboard.redesignUrlLabel}</Label>
            <Input id="redesign-url" type="url" required value={url} onChange={(e) => setUrl(e.target.value)} placeholder={dict.dashboard.redesignUrlPlaceholder} disabled={pending || analyzing} dir="ltr" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="redesign-notes">{dict.dashboard.redesignNotesLabel}</Label>
            <Textarea id="redesign-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={dict.dashboard.redesignNotesPlaceholder} rows={4} maxLength={1200} disabled={pending || analyzing} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => void handleAnalyze()} disabled={analyzing || pending || !url.trim()}>
              {analyzing ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Wand2 className="size-4" aria-hidden="true" />}
              {analyzing ? dict.dashboard.redesignAnalyzing : dict.dashboard.redesignAnalyzeCta}
            </Button>
            <p className="self-center text-[11px] text-muted">{dict.dashboard.redesignReportBody}</p>
          </div>
          {report ? (
            <div className="rounded-2xl border border-line bg-surface p-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">{dict.dashboard.redesignReportTitle}</p>
              <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap text-[12px] leading-relaxed text-ink/85 font-sans">{report}</pre>
            </div>
          ) : null}
          <SubmitRow dict={dict} locale={locale} credits={credits} cost={cost} pending={pending} canSubmit={canSubmitRedesign} label={dict.dashboard.redesignStartCta} pendingLabel={dict.dashboard.redesignStarting} BackArrow={BackArrow} />
        </form>
      ) : null}

      {mode === "screenshot" ? (
        <form onSubmit={handleScreenshot} className="space-y-4">
          <div className="space-y-1.5">
            <Label>{dict.dashboard.screenshotLabel}</Label>
            <p className="text-[12px] leading-relaxed text-muted">{dict.dashboard.screenshotBody}</p>
            <div
              className="rounded-2xl border border-dashed border-line-strong bg-surface px-4 py-8 text-center"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); void onPickFiles(e.dataTransfer.files); }}
            >
              <ImageUp className="mx-auto size-5 text-muted" aria-hidden="true" />
              <p className="mt-2 text-[12px] text-muted">{dict.dashboard.screenshotDrop}</p>
              <p className="mt-1 text-[10.5px] text-muted/80">{dict.dashboard.screenshotHint}</p>
              <div className="mt-4">
                <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={pending}>
                  {dict.dashboard.screenshotLabel}
                </Button>
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden" onChange={(e) => void onPickFiles(e.target.files)} />
              </div>
            </div>
            {images.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {images.map((img, i) => (
                  <div key={`${img.name}-${i}`} className="group relative overflow-hidden rounded-xl border border-line bg-canvas">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.dataUrl} alt={img.name} className="aspect-[4/3] w-full object-cover object-top" />
                    <button type="button" className="absolute end-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-ink/75 text-canvas" onClick={() => setImages(images.filter((_, idx) => idx !== i))} aria-label="Remove">
                      <X className="size-3" />
                    </button>
                    <p className="truncate px-2 py-1.5 text-[10px] text-muted">{img.name}</p>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label>{dict.dashboard.screenshotStyleLabel}</Label>
            <div className="space-y-2">
              {([
                ["close", dict.dashboard.screenshotStyleClose],
                ["inspired", dict.dashboard.screenshotStyleInspired],
                ["improve", dict.dashboard.screenshotStyleImprove],
              ] as const).map(([value, label]) => (
                <label key={value} className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 text-[12px] ${style === value ? "border-[#cfc6ff] bg-[#f3f1ff]" : "border-line bg-surface"}`}>
                  <input type="radio" name="screenshot-style" value={value} checked={style === value} onChange={() => setStyle(value)} className="mt-0.5" />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="shot-notes">{dict.dashboard.screenshotNotesLabel}</Label>
            <Textarea id="shot-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={dict.dashboard.screenshotNotesPlaceholder} rows={3} maxLength={1200} disabled={pending} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="project-name-shot">{dict.dashboard.createName}</Label>
            <Input id="project-name-shot" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder={dict.dashboard.createNamePlaceholder} disabled={pending} />
          </div>
          <SubmitRow dict={dict} locale={locale} credits={credits} cost={cost} pending={pending} canSubmit={canSubmitScreenshot} label={dict.dashboard.screenshotStartCta} pendingLabel={dict.dashboard.screenshotStarting} BackArrow={BackArrow} />
        </form>
      ) : null}


      <label className="flex items-center gap-2 text-[12px] text-muted">
        <input type="checkbox" checked={useBrand} onChange={(e) => setUseBrand(e.target.checked)} />
        <span>{dict.dashboard.useBrandLabel}</span>
      </label>
      {mode === "describe" ? (
        <label className="flex items-center gap-2 text-[12px] text-muted">
          <input type="checkbox" checked={threeVariations} onChange={(e) => setThreeVariations(e.target.checked)} />
          <span>{locale === "ar" ? "أنشئ 3 اتجاهات تصميم مختلفة (A/B/C)" : "Generate 3 design directions (A/B/C)"}</span>
        </label>
      ) : null}
      {!aiConfigured ? (
        <p className="text-[11px] text-muted">{dict.dashboard.notConfiguredBody}</p>
      ) : null}
    </div>
  );
}

function SubmitRow({
  dict,
  locale,
  credits,
  cost,
  pending,
  canSubmit,
  label,
  pendingLabel,
  BackArrow,
}: {
  dict: Dictionary;
  locale: Locale;
  credits: number;
  cost: number;
  pending: boolean;
  canSubmit: boolean;
  label: string;
  pendingLabel: string;
  BackArrow: typeof ArrowLeft;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
      <p className="text-[11px] text-muted">
        {interpolate(dict.dashboard.creditsCost, {
          cost: formatNumber(cost, locale),
        })}{" "}
        · {interpolate(dict.workspace.creditsLeft, { count: formatNumber(credits, locale) })}
      </p>
      <div className="flex items-center gap-2">
        <Button asChild type="button" variant="ghost">
          <Link href="/dashboard">
            <BackArrow className="size-4 flip-x" aria-hidden="true" />
            {dict.common.cancel}
          </Link>
        </Button>
        <Button type="submit" variant="accent" disabled={!canSubmit}>
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Sparkles className="size-4" aria-hidden="true" />}
          {pending ? pendingLabel : label}
        </Button>
      </div>
    </div>
  );
}
