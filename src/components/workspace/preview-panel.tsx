"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ExternalLink,
  Loader2,
  Maximize2,
  Minimize2,
  Monitor,
  RefreshCw,
  Smartphone,
  Tablet,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Dictionary } from "@/lib/i18n/dictionaries/ar";
import type { WorkspacePreview } from "./types";

type Device = "desktop" | "tablet" | "mobile";

const DEVICE_WIDTHS: Record<Device, string> = {
  desktop: "max-w-none",
  tablet: "max-w-[834px]",
  mobile: "max-w-[390px]",
};

export function PreviewPanel({
  preview,
  busy,
  dict,
  projectName,
  liveUrl,
  canBuild,
  onBuild,
  onNavigate,
  onRefresh,
}: {
  preview: WorkspacePreview | null;
  busy: boolean;
  dict: Dictionary;
  projectName: string;
  liveUrl: string | null;
  canBuild: boolean;
  onBuild: () => void;
  onNavigate: (entry: string) => void;
  onRefresh: () => void;
}) {
  const [device, setDevice] = useState<Device>("desktop");
  const [fullscreen, setFullscreen] = useState(false);
  const [frameKey, setFrameKey] = useState(0);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (!event.data) return;
      const data = event.data as {
        source?: string;
        type?: string;
        path?: string;
        message?: string;
      };
      if (data.source !== "forma-preview") return;
      if (data.type === "navigate" && typeof data.path === "string") {
        onNavigate(data.path);
      }
      if (data.type === "form" && typeof data.message === "string") {
        toast.info(data.message);
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [onNavigate]);

  useEffect(() => {
    if (!fullscreen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setFullscreen(false);
    }
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [fullscreen]);

  const refresh = useCallback(() => {
    setFrameKey((key) => key + 1);
    onRefresh();
  }, [onRefresh]);

  const devices: { id: Device; label: string; icon: typeof Monitor }[] = [
    { id: "desktop", label: dict.workspace.desktop, icon: Monitor },
    { id: "tablet", label: dict.workspace.tablet, icon: Tablet },
    { id: "mobile", label: dict.workspace.mobile, icon: Smartphone },
  ];

  const renderToolbar = () => {
    return (
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-line bg-white/90 px-3 backdrop-blur">
        <div className="flex min-w-0 items-center gap-2">
          <span className="hidden size-1.5 shrink-0 rounded-full bg-[#12b47e] sm:block" aria-hidden="true" />
          <span className="hidden max-w-36 truncate text-[12px] text-muted sm:block">
            {dict.workspace.previewTitle}
          </span>
          {preview && preview.pages.length > 1 ? (
            <label className="flex min-w-0 items-center gap-1.5">
              <span className="sr-only">{dict.workspace.pageSelect}</span>
              <select
                value={preview.entry}
                onChange={(event) => onNavigate(event.target.value)}
                className="h-8 max-w-44 truncate rounded-[10px] border border-line-strong bg-white px-2 text-[11.5px] text-ink outline-none focus-visible:border-accent/40"
              >
                {preview.pages.map((page) => (
                  <option key={page.path} value={page.path}>
                    {page.label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>

        <div className="flex items-center gap-1">
          <div className="me-1 hidden items-center gap-0.5 rounded-xl border border-line bg-[#faf9ff] p-0.5 sm:flex">
            {devices.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setDevice(id)}
                aria-label={label}
                aria-pressed={device === id}
                className={cn(
                  "grid size-7 place-items-center rounded-lg text-muted transition-colors hover:text-[#4332e0]",
                  device === id && "bg-white text-[#4332e0] shadow-[0_1px_2px_rgba(22,18,63,.08)]",
                )}
              >
                <Icon className="size-3.5" aria-hidden="true" />
              </button>
            ))}
          </div>
          {liveUrl ? (
            <Button asChild variant="ghost" size="iconSm" aria-label={dict.workspace.viewLive}>
              <a href={liveUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
            </Button>
          ) : null}
          <Button
            variant="ghost"
            size="iconSm"
            onClick={refresh}
            aria-label={dict.workspace.refreshPreview}
            disabled={busy && !preview}
          >
            {busy ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="size-3.5" aria-hidden="true" />
            )}
          </Button>
          <Button
            variant="ghost"
            size="iconSm"
            onClick={() => setFullscreen((value) => !value)}
            aria-label={fullscreen ? dict.workspace.exitFullscreen : dict.workspace.fullscreen}
          >
            {fullscreen ? (
              <Minimize2 className="size-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="size-3.5" aria-hidden="true" />
            )}
          </Button>
        </div>
      </div>
    );
  };

  const renderFrame = () => {
    if (!preview) {
      return (
        <div className="flex h-full items-center justify-center p-6">
          <div className="max-w-sm text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-[16px] border border-line-strong bg-white shadow-[0_1px_2px_rgba(22,18,63,.04)]">
              {busy ? (
                <Loader2 className="size-5 animate-spin text-muted" aria-hidden="true" />
              ) : (
                <Wand2 className="size-5" aria-hidden="true" />
              )}
            </span>
            <h3 className="mt-4 text-lg font-bold tracking-tight text-ink">
              {dict.workspace.previewEmpty}
            </h3>
            <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
              {dict.workspace.previewEmptyBody}
            </p>
            {!busy && canBuild ? (
              <Button variant="accent" size="sm" className="mt-5" onClick={onBuild}>
                <Wand2 aria-hidden="true" />
                {dict.workspace.buildNow}
              </Button>
            ) : null}
          </div>
        </div>
      );
    }

    return (
      <div className="flex h-full w-full items-center justify-center">
        <div
          className={cn(
            "relative h-full w-full overflow-hidden bg-white transition-[max-width] duration-300",
            fullscreen
              ? "sm:max-w-[1440px] sm:rounded-xl sm:shadow-[0_40px_90px_-40px_rgba(41,30,120,.45)]"
              : cn(DEVICE_WIDTHS[device], "sm:rounded-xl sm:border sm:border-line sm:shadow-[0_24px_50px_-30px_rgba(22,18,63,.38)]"),
          )}
        >
          <iframe
            key={`${frameKey}-${preview.entry}-${device}`}
            title={`${projectName} — ${dict.workspace.previewTitle}`}
            srcDoc={preview.html}
            sandbox="allow-scripts allow-forms allow-popups"
            className="h-full w-full border-0 bg-white"
          />
        </div>
      </div>
    );
  };

  if (fullscreen) {
    return (
      <div className="fixed inset-0 z-[90] flex flex-col bg-[#f7f6ff]">
        {renderToolbar()}
        <div
          className="flex-1 overflow-auto p-3 sm:p-6"
          style={{
            backgroundColor: "#f7f6ff",
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgba(91,75,255,.12) 1px, transparent 1.3px), linear-gradient(160deg, #f3f1ff 0%, #faf9ff 55%, #fff4ee 100%)",
            backgroundSize: "20px 20px, auto",
          }}
        >
          {renderFrame()}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {renderToolbar()}
      <div
        className="flex min-h-0 flex-1 overflow-auto p-3 sm:p-5"
        style={{
          backgroundColor: "#f7f6ff",
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgba(91,75,255,.12) 1px, transparent 1.3px), linear-gradient(160deg, #f3f1ff 0%, #faf9ff 55%, #fff4ee 100%)",
            backgroundSize: "20px 20px, auto",
        }}
      >
        {renderFrame()}
      </div>
    </div>
  );
}
