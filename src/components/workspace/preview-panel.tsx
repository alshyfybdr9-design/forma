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
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-line bg-surface/80 px-3 backdrop-blur">
        <div className="flex min-w-0 items-center gap-2">
          <span className="hidden size-1.5 shrink-0 rounded-full bg-accent-strong sm:block" aria-hidden="true" />
          <span className="hidden max-w-36 truncate text-[12px] text-muted sm:block">
            {dict.workspace.previewTitle}
          </span>
          {preview && preview.pages.length > 1 ? (
            <label className="flex min-w-0 items-center gap-1.5">
              <span className="sr-only">{dict.workspace.pageSelect}</span>
              <select
                value={preview.entry}
                onChange={(event) => onNavigate(event.target.value)}
                className="h-8 max-w-44 truncate rounded-lg border border-line bg-canvas px-2 text-[11.5px] text-ink outline-none focus-visible:border-ink/30"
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
          <div className="me-1 hidden items-center gap-0.5 rounded-lg border border-line bg-canvas p-0.5 sm:flex">
            {devices.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setDevice(id)}
                aria-label={label}
                aria-pressed={device === id}
                className={cn(
                  "grid size-7 place-items-center rounded-md text-muted transition-colors hover:text-ink",
                  device === id && "bg-surface text-ink shadow-[0_1px_2px_rgba(23,23,15,0.08)]",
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
            <span className="mx-auto flex size-12 items-center justify-center rounded-full border border-line-strong bg-surface">
              {busy ? (
                <Loader2 className="size-5 animate-spin text-muted" aria-hidden="true" />
              ) : (
                <Wand2 className="size-5" aria-hidden="true" />
              )}
            </span>
            <h3 className="mt-4 text-lg font-light tracking-tight">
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
              ? "sm:max-w-[1440px] sm:rounded-xl sm:shadow-[0_30px_80px_-40px_rgba(23,23,15,0.55)]"
              : cn(DEVICE_WIDTHS[device], "sm:rounded-xl sm:border sm:border-line sm:shadow-[0_18px_50px_-34px_rgba(23,23,15,0.5)]"),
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
      <div className="fixed inset-0 z-[90] flex flex-col bg-canvas">
        {renderToolbar()}
        <div
          className="flex-1 overflow-auto p-3 sm:p-6"
          style={{
            backgroundColor: "#e9e4d7",
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgba(23,23,15,0.1) 1px, transparent 0)",
            backgroundSize: "18px 18px",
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
          backgroundColor: "#e9e4d7",
          backgroundImage:
            "radial-gradient(circle at 1px 1px, rgba(23,23,15,0.1) 1px, transparent 0)",
          backgroundSize: "18px 18px",
        }}
      >
        {renderFrame()}
      </div>
    </div>
  );
}
