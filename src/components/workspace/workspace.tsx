"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Download,
  Globe2,
  History,
  Loader2,
  MessageSquare,
  Settings2,
  Sparkles,
  Square,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { ClientApiError, errorDetails, parseApiError } from "@/lib/client-api";
import { formatNumber } from "@/lib/format";
import { interpolate } from "@/lib/i18n/interpolate";
import type { Dictionary } from "@/lib/i18n/dictionaries/ar";
import type { Locale } from "@/lib/i18n/config";
import type { ProfileRow, ProjectStatus } from "@/lib/supabase/types";
import { PreviewPanel } from "./preview-panel";
import { ProjectSettingsDialog } from "./project-settings-dialog";
import { PublishDialog } from "./publish-dialog";
import { VersionsDialog } from "./versions-dialog";
import { ReviewDialog } from "./review-dialog";
import type {
  OperationStatus,
  WorkspaceMessage,
  WorkspacePreview,
  WorkspacePublication,
  WorkspaceVersion,
} from "./types";

type MobileTab = "chat" | "preview";

type OperationError = {
  message: string;
  refunded?: boolean;
  charged?: boolean;
};

type SSEEvent = {
  type: string;
  mode?: string;
  status?: OperationStatus;
  summary?: string;
  versionNumber?: number;
  balance?: number;
  fileCount?: number;
  code?: string;
  message?: string;
  details?: unknown;
};

export function Workspace({
  dict,
  locale,
  profile,
  project,
  initialMessages,
  initialVersions,
  initialPublication,
  initialPreview,
  hasFiles: initialHasFiles,
  aiConfigured,
  autoStart,
  generationCost,
  editCost,
}: {
  dict: Dictionary;
  locale: Locale;
  profile: ProfileRow;
  project: {
    id: string;
    name: string;
    description: string | null;
    status: ProjectStatus;
    isGenerating: boolean;
  };
  initialMessages: WorkspaceMessage[];
  initialVersions: WorkspaceVersion[];
  initialPublication: WorkspacePublication | null;
  initialPreview: WorkspacePreview | null;
  hasFiles: boolean;
  aiConfigured: boolean;
  autoStart: boolean;
  generationCost: number;
  editCost: number;
}) {
  const router = useRouter();
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description ?? "");
  const [messages, setMessages] = useState(initialMessages);
  const [versions, setVersions] = useState(initialVersions);
  const [publication, setPublication] = useState(initialPublication);
  const [preview, setPreview] = useState(initialPreview);
  const [hasFiles, setHasFiles] = useState(initialHasFiles);
  const [credits, setCredits] = useState(profile.credits_balance);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(project.isGenerating);
  const [canStop, setCanStop] = useState(false);
  const [status, setStatus] = useState<OperationStatus | null>(
    project.isGenerating ? "planning" : null,
  );
  const [error, setError] = useState<OperationError | null>(null);
  const [mobileTab, setMobileTab] = useState<MobileTab>("chat");
  const [dialog, setDialog] = useState<"publish" | "versions" | "settings" | "review" | null>(null);
  const [exporting, setExporting] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const previewRef = useRef<WorkspacePreview | null>(initialPreview);
  const autoAttempted = useRef(false);

  const live = publication?.status === "published";
  const cost = hasFiles ? editCost : generationCost;
  const showSite = Boolean(preview);
  const BackArrow = locale === "ar" ? ArrowRight : ArrowLeft;

  const messageKey = initialMessages.map((message) => message.id).join(":");
  const versionKey = initialVersions.map((version) => version.id).join(":");
  const publicationKey = initialPublication
    ? `${initialPublication.id}:${initialPublication.status}:${initialPublication.url}`
    : "none";

  useEffect(() => {
    // Server props are authoritative after router.refresh(); reconciling in an
    // effect keeps the optimistic chat state without remounting the workspace.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- refresh reconciliation
    setMessages(initialMessages);
    // The server response is canonical after a refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messageKey]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- refresh reconciliation
    setVersions(initialVersions);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versionKey]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- refresh reconciliation
    setPublication(initialPublication);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publicationKey]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- refresh reconciliation
    setCredits(profile.credits_balance);
  }, [profile.credits_balance]);

  useEffect(() => {
    previewRef.current = preview;
  }, [preview]);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    element.scrollTop = element.scrollHeight;
  }, [messages, busy, error]);

  function localizedError(code: string | undefined, fallback: string): string {
    if (code) {
      const messages = dict.errors as Record<string, string>;
      if (messages[code]) return messages[code];
    }
    return fallback;
  }

  async function loadPreview(entry?: string) {
    const target = entry ?? previewRef.current?.entry ?? "index.html";
    try {
      const response = await fetch(
        `/api/projects/${project.id}/preview?file=${encodeURIComponent(target)}`,
        { cache: "no-store" },
      );
      if (!response.ok) {
        if (response.status === 404) {
          setPreview(null);
          return;
        }
        throw await parseApiError(response);
      }
      const data = (await response.json()) as WorkspacePreview;
      setPreview(data);
      previewRef.current = data;
      setHasFiles(true);
    } catch (caught) {
      if (caught instanceof ClientApiError && caught.code === "PREVIEW_EMPTY") {
        setPreview(null);
        return;
      }
      toast.error(dict.workspace.previewError);
    }
  }

  function handleEvent(event: SSEEvent): boolean {
    if (event.type === "status" && event.status) {
      setStatus(event.status);
      setBusy(true);
      return false;
    }
    if (event.type === "done") {
      setStatus(null);
      setHasFiles(true);
      if (typeof event.balance === "number") setCredits(event.balance);
      const summary =
        event.summary?.trim() || localizedError(undefined, dict.workspace.done);
      setMessages((current) => [
        ...current,
        {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content: summary,
          createdAt: new Date().toISOString(),
        },
      ]);
      void loadPreview();
      if (typeof window !== "undefined" && window.matchMedia("(max-width: 1023px)").matches) {
        setMobileTab("preview");
      }
      return true;
    }
    if (event.type === "error") {
      const details =
        event.details && typeof event.details === "object"
          ? (event.details as Record<string, unknown>)
          : null;
      setError({
        message: localizedError(event.code, event.message ?? dict.workspace.failed),
        refunded: details?.refunded === true,
        charged: details?.charged === true,
      });
      return true;
    }
    return false;
  }

  async function consume(response: Response) {
    if (!response.body) {
      throw new ClientApiError("AI_FAILED", dict.workspace.failed, 502);
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let settled = false;

    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let boundary = buffer.indexOf("\n\n");
      while (boundary >= 0) {
        const block = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        const data = block
          .split("\n")
          .filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).trim())
          .join("");
        if (data) {
          try {
            const event = JSON.parse(data) as SSEEvent;
            if (handleEvent(event)) settled = true;
          } catch {
            // Ignore malformed frames; the stream may include comments.
          }
        }
        boundary = buffer.indexOf("\n\n");
      }
    }

    if (!settled && !abortRef.current?.signal.aborted) {
      setError({ message: dict.workspace.failed });
    }
  }

  async function runOperation(text?: string) {
    if (busy) return;
    if (!aiConfigured) {
      setError({ message: dict.workspace.aiNotConfigured });
      return;
    }
    const prompt = text?.trim();
    if (text !== undefined && !prompt) return;

    const currentCost = hasFiles ? editCost : generationCost;
    if (credits < currentCost) {
      setError({
        message: interpolate(dict.workspace.insufficientCredits, {
          cost: currentCost,
          balance: credits,
        }),
      });
      return;
    }

    setError(null);
    setBusy(true);
    setStatus("planning");
    setCanStop(true);
    setDraft("");
    if (prompt) {
      setMessages((current) => [
        ...current,
        {
          id: `user-${Date.now()}`,
          role: "user",
          content: prompt,
          createdAt: new Date().toISOString(),
        },
      ]);
    }

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch(`/api/projects/${project.id}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(prompt ? { prompt } : {}),
        signal: controller.signal,
      });
      if (!response.ok) throw await parseApiError(response);
      await consume(response);
    } catch (caught) {
      if (controller.signal.aborted) {
        toast.info(dict.workspace.stopped);
      } else if (caught instanceof ClientApiError) {
        const details = errorDetails(caught);
        setError({
          message: localizedError(caught.code, caught.message),
          refunded: details?.refunded === true,
          charged: details?.charged === true,
        });
      } else {
        setError({ message: dict.common.networkError });
      }
    } finally {
      abortRef.current = null;
      setBusy(false);
      setCanStop(false);
      setStatus(null);
      router.refresh();
    }
  }

  useEffect(() => {
    if (autoAttempted.current) return;
    if (!aiConfigured || busy) return;
    if (initialHasFiles || initialMessages.length === 0) return;
    // Allow autostart when the only assistant message is a pre-generated analysis report.
    const hasAssistantResult = initialMessages.some(
      (message) =>
        message.role === "assistant" &&
        !message.content.startsWith("# Website Redesign Analysis") &&
        !message.content.startsWith("# تحليل إعادة تصميم الموقع"),
    );
    if (hasAssistantResult) return;

    const key = `forma:autostart:${project.id}`;
    if (!autoStart && window.sessionStorage.getItem(key)) return;
    window.sessionStorage.setItem(key, "1");
    autoAttempted.current = true;

    if (autoStart) {
      window.history.replaceState(null, "", `/dashboard/projects/${project.id}`);
    }
    const timer = window.setTimeout(() => {
      void runOperation();
    }, 320);
    return () => window.clearTimeout(timer);
    // Autostart is intentionally evaluated once per mounted workspace.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function exportZip() {
    setExporting(true);
    try {
      const response = await fetch(`/api/projects/${project.id}/export`);
      if (!response.ok) throw await parseApiError(response);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `forma-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "website"}.zip`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      toast.success(dict.workspace.exportReady);
    } catch (caught) {
      if (caught instanceof ClientApiError) {
        toast.error(localizedError(caught.code, caught.message));
      } else {
        toast.error(dict.common.unexpectedError);
      }
    } finally {
      setExporting(false);
    }
  }

  const visibleMessages = useMemo(
    () => messages.filter((message) => message.role === "user" || message.role === "assistant"),
    [messages],
  );

  const statusText =
    status === "writing"
      ? dict.workspace.writing
      : status === "saving"
        ? dict.workspace.saving
        : dict.workspace.planning;

  const composer = (
    <div className="shrink-0 border-t border-line bg-white p-3">
      {error ? (
        <div
          role="alert"
          className="mb-2 rounded-[16px] border border-danger/20 bg-danger-soft/80 px-3 py-2.5 text-[11.5px] leading-relaxed text-danger"
        >
          <p className="flex items-start gap-1.5 font-medium">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {error.message}
          </p>
          {error.refunded ? (
            <p className="mt-1 ps-5 text-[10.5px] text-ink/60">{dict.workspace.refunded}</p>
          ) : null}
          {error.charged ? (
            <p className="mt-1 ps-5 text-[10.5px] text-ink/60">{dict.workspace.charged}</p>
          ) : null}
        </div>
      ) : null}

      {!aiConfigured ? (
        <p className="mb-2 flex items-start gap-1.5 rounded-[16px] border border-line bg-accent-soft/60 px-3 py-2 text-[11px] leading-relaxed">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {dict.workspace.aiNotConfigured}
        </p>
      ) : null}

      {busy ? (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-[16px] border border-line bg-[#faf9ff] px-3 py-2">
          <span className="flex items-center gap-2 text-[11.5px] text-muted">
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            {statusText}
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => abortRef.current?.abort()}
            disabled={!canStop}
          >
            <Square className="size-3" aria-hidden="true" />
            {dict.workspace.stop}
          </Button>
        </div>
      ) : null}

      <div className="rounded-[18px] border border-line-strong bg-white shadow-[0_1px_2px_rgba(22,18,63,.03)] focus-within:border-accent/40 focus-within:ring-4 focus-within:ring-accent/10">
        <Textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value.slice(0, 2000))}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              if (!busy && draft.trim()) void runOperation(draft);
            }
          }}
          placeholder={dict.workspace.composerPlaceholder}
          rows={2}
          disabled={busy}
          className="max-h-36 min-h-[3.4rem] resize-none border-0 bg-transparent px-3 py-2.5 text-[13px] shadow-none focus-visible:ring-0"
          aria-label={dict.workspace.composerPlaceholder}
        />
        <div className="flex items-center justify-between gap-2 px-2.5 pb-2">
          <span className="truncate text-[10px] text-muted" title={dict.workspace.composerHint}>
            {interpolate(dict.workspace.estimate, {
              cost: formatNumber(cost, locale),
            })}{" "}
            · {interpolate(dict.workspace.creditsLeft, {
              count: formatNumber(credits, locale),
            })}
          </span>
          <Button
            type="button"
            size="iconSm"
            variant={draft.trim() && !busy ? "accent" : "subtle"}
            disabled={busy || !draft.trim()}
            onClick={() => void runOperation(draft)}
            aria-label={dict.workspace.send}
          >
            <ArrowUp className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>
      <p className="mt-1.5 px-1 text-[9.5px] text-muted/70">{dict.workspace.composerHint}</p>
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-line bg-white/90 px-3 backdrop-blur sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <Button asChild variant="ghost" size="iconSm" aria-label={dict.workspace.backToDashboard}>
            <Link href="/dashboard">
              <BackArrow className="size-4" aria-hidden="true" />
            </Link>
          </Button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-[13px] font-medium">{name}</h1>
              <Badge
                variant={live ? "success" : "outline"}
                className="hidden text-[9px] sm:inline-flex"
              >
                {live ? dict.workspace.published : dict.workspace.draft}
              </Badge>
            </div>
            <p className="truncate text-[10px] text-muted">
              {busy ? dict.workspace.generationPending : dict.workspace.savedStatus}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <span className="me-1 hidden items-center gap-1.5 rounded-full border border-line bg-[#faf9ff] px-3 py-1.5 text-[11px] font-medium text-muted tabular-nums md:inline-flex">
            <Sparkles className="size-3 text-accent-strong" aria-hidden="true" />
            {formatNumber(credits, locale)}
          </span>
          <Button
            type="button"
            size="iconSm"
            variant="ghost"
            onClick={() => void exportZip()}
            disabled={exporting || !hasFiles}
            aria-label={dict.workspace.exportZip}
            title={dict.workspace.exportZip}
          >
            {exporting ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Download aria-hidden="true" />
            )}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="accent"
            className="h-8 px-2.5"
            onClick={() => setDialog("publish")}
            disabled={!hasFiles}
          >
            <Globe2 className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{dict.workspace.publish}</span>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="iconSm" aria-label={dict.workspace.settings}>
                <Settings2 aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>{name}</DropdownMenuLabel>
              <DropdownMenuItem onSelect={() => setDialog("review")} disabled={!hasFiles}>
                <Sparkles className="size-3.5" aria-hidden="true" />
                {locale === "ar" ? "مراجعة تحسين التصميم" : "Design review"}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setDialog("versions")}>
                <History className="size-3.5" aria-hidden="true" />
                {dict.workspace.versions}
                <span className="ms-auto text-[10px] text-muted">{versions.length}</span>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setDialog("settings")}>
                <Settings2 className="size-3.5" aria-hidden="true" />
                {dict.workspace.settings}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => {
                  void exportZip();
                }}
                disabled={!hasFiles}
              >
                <Download className="size-3.5" aria-hidden="true" />
                {dict.workspace.exportZip}
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/dashboard">
                  <BackArrow className="size-3.5" aria-hidden="true" />
                  {dict.workspace.goToDashboard}
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        <section
          className={`flex min-h-0 min-w-0 flex-col border-line bg-surface/35 lg:flex lg:w-[24rem] lg:shrink-0 lg:border-e xl:w-[26rem] ${
            mobileTab === "chat" ? "w-full" : "hidden"
          }`}
          aria-label={dict.workspace.chatTitle}
        >
          <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-line px-4">
            <div>
              <h2 className="text-[12.5px] font-medium">{dict.workspace.chatTitle}</h2>
              <p className="text-[10.5px] text-muted">{dict.workspace.chatSubtitle}</p>
            </div>
            <span className="flex items-center gap-1 text-[10px] text-muted">
              <span className="size-1.5 rounded-full bg-accent-strong" aria-hidden="true" />
              {dict.workspace.generating}
            </span>
          </div>

          <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-3.5 py-4">
            {visibleMessages.length === 0 && !busy ? (
              <div className="rounded-[22px] border border-dashed border-line-strong bg-white px-4 py-6">
                <span className="grid size-9 place-items-center rounded-[13px] bg-[#fff3c4] text-[#8a5a00]">
                  <MessageSquare className="size-4" aria-hidden="true" />
                </span>
                <h3 className="mt-3 text-[15px] font-light tracking-tight">
                  {dict.workspace.chatEmptyTitle}
                </h3>
                <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
                  {dict.workspace.chatEmptyBody}
                </p>
                <p className="mt-4 text-[10px] font-medium uppercase tracking-[0.12em] text-muted">
                  {dict.workspace.editExamplesLabel}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {dict.workspace.editExamples.map((example) => (
                    <button
                      key={example}
                      type="button"
                      onClick={() => setDraft(example)}
                      className="rounded-full border border-line bg-white px-2.5 py-1 text-[10.5px] text-ink/75 transition-colors hover:bg-accent-soft/60 hover:text-[#4332e0]"
                    >
                      {example}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="space-y-3.5">
              {visibleMessages.map((message) =>
                message.role === "user" ? (
                  <div key={message.id} className="flex justify-end">
                    <div className="max-w-[90%] rounded-[18px] rounded-ee-md bg-accent px-3.5 py-2.5 text-[12px] leading-relaxed text-white whitespace-pre-wrap shadow-[0_10px_20px_-14px_rgba(91,75,255,.9)]">
                      {message.content}
                    </div>
                  </div>
                ) : (
                  <div key={message.id} className="flex items-start gap-2.5">
                    <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-[10px] bg-[#FFD447]">
                      <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 max-w-[92%] rounded-[18px] rounded-ss-md border border-line bg-[#f7f6ff] px-3.5 py-2.5">
                      <p className="whitespace-pre-wrap text-[12px] leading-relaxed text-ink/85">
                        {message.content}
                      </p>
                    </div>
                  </div>
                ),
              )}

              {busy ? (
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-[10px] bg-[#FFD447]">
                    <Loader2 className="size-3 animate-spin text-accent" aria-hidden="true" />
                  </span>
                  <div className="rounded-2xl rounded-ss-md border border-line bg-surface px-3.5 py-2.5">
                    <p className="flex items-center gap-1.5 text-[11.5px] text-muted">
                      {statusText}
                      <span className="flex gap-0.5" aria-hidden="true">
                        <span className="size-1 animate-pulse rounded-full bg-ink/40" />
                        <span
                          className="size-1 animate-pulse rounded-full bg-ink/40"
                          style={{ animationDelay: "150ms" }}
                        />
                        <span
                          className="size-1 animate-pulse rounded-full bg-ink/40"
                          style={{ animationDelay: "300ms" }}
                        />
                      </span>
                    </p>
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          {composer}
        </section>

        <section
          className={`min-h-0 min-w-0 flex-1 bg-[radial-gradient(circle_at_1px_1px,rgba(91,75,255,.12)_1px,transparent_1.3px)_0_0/20px_20px,linear-gradient(160deg,#f3f1ff_0%,#faf9ff_55%,#fff4ee_100%)] lg:flex ${
            mobileTab === "preview" ? "flex w-full" : "hidden"
          }`}
          aria-label={dict.workspace.previewTitle}
        >
          <div className="flex min-h-0 w-full flex-col">
            {showSite || !busy ? (
              <PreviewPanel
                preview={preview}
                busy={busy}
                dict={dict}
                projectName={name}
                liveUrl={live ? publication?.url ?? null : null}
                canBuild={visibleMessages.some((message) => message.role === "user") && aiConfigured}
                onBuild={() => void runOperation()}
                onNavigate={(entry) => void loadPreview(entry)}
                onRefresh={() => void loadPreview()}
              />
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
                <span className="grid size-12 place-items-center rounded-full bg-surface shadow-sm">
                  <Wand2 className="size-5 text-muted" aria-hidden="true" />
                </span>
                <p className="max-w-xs text-[13px] font-light">{dict.workspace.generationPending}</p>
                <p className="max-w-xs text-[11px] text-muted">{statusText}</p>
              </div>
            )}
          </div>
        </section>
      </div>

      <div className="grid shrink-0 grid-cols-2 border-t border-line bg-surface lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab("chat")}
          aria-pressed={mobileTab === "chat"}
          className={`flex h-11 items-center justify-center gap-1.5 text-[11.5px] font-medium transition-colors ${
            mobileTab === "chat" ? "bg-accent-soft/60 text-ink" : "text-muted"
          }`}
        >
          <MessageSquare className="size-3.5" aria-hidden="true" />
          {dict.workspace.chatToggle}
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("preview")}
          aria-pressed={mobileTab === "preview"}
          className={`flex h-11 items-center justify-center gap-1.5 border-s border-line text-[11.5px] font-medium transition-colors ${
            mobileTab === "preview" ? "bg-accent-soft/60 text-ink" : "text-muted"
          }`}
        >
          <Globe2 className="size-3.5" aria-hidden="true" />
          {dict.workspace.previewToggle}
        </button>
      </div>

      {dialog === "publish" ? (
        <PublishDialog
          open
          onOpenChange={(open) => setDialog(open ? "publish" : null)}
          projectId={project.id}
          projectName={name}
          publication={publication}
          dict={dict}
          onUpdated={(updated) => {
            setPublication(updated);
            router.refresh();
          }}
        />
      ) : null}

      {dialog === "versions" ? (
        <VersionsDialog
          open
          onOpenChange={(open) => setDialog(open ? "versions" : null)}
          projectId={project.id}
          versions={versions}
          dict={dict}
          locale={locale}
          onRestored={() => {
            void loadPreview();
            router.refresh();
          }}
        />
      ) : null}

      {dialog === "settings" ? (
        <ProjectSettingsDialog
          open
          onOpenChange={(open) => setDialog(open ? "settings" : null)}
          projectId={project.id}
          initialName={name}
          initialDescription={description}
          dict={dict}
          onSaved={(nextName, nextDescription) => {
            setName(nextName);
            setDescription(nextDescription);
            router.refresh();
          }}
          onDeleted={() => router.push("/dashboard")}
        />
      ) : null}

      {dialog === "review" ? (
        <ReviewDialog
          open
          onOpenChange={(open) => setDialog(open ? "review" : null)}
          projectId={project.id}
          locale={locale}
          onApply={(prompt) => setDraft(prompt)}
        />
      ) : null}

      <div className="sr-only" aria-live="polite">
        {busy ? statusText : ""}
      </div>
    </div>
  );
}
