"use client";

import { useState } from "react";
import { ArrowUpRight, History, Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ClientApiError, parseApiError } from "@/lib/client-api";
import { formatDateTime } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n/dictionaries/ar";
import type { Locale } from "@/lib/i18n/config";
import type { WorkspaceVersion } from "./types";

function versionTitle(version: WorkspaceVersion, dict: Dictionary): string {
  const label = version.label?.toLowerCase() ?? "";
  if (label.includes("restor")) return dict.workspace.versionRestore;
  if (label.includes("initial") || label.includes("generat")) {
    return dict.workspace.versionGenerated;
  }
  if (label.includes("publish")) return dict.workspace.versionPublish;
  return dict.workspace.versionEdited;
}

export function VersionsDialog({
  open,
  onOpenChange,
  projectId,
  versions,
  dict,
  locale,
  onRestored,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  versions: WorkspaceVersion[];
  dict: Dictionary;
  locale: Locale;
  onRestored: () => void;
}) {
  const [selected, setSelected] = useState<WorkspaceVersion | null>(null);
  const [pending, setPending] = useState(false);

  async function restore() {
    if (!selected) return;
    setPending(true);
    try {
      const response = await fetch(
        `/api/projects/${projectId}/versions/${selected.id}/restore`,
        { method: "POST" },
      );
      if (!response.ok) throw await parseApiError(response);
      toast.success(dict.workspace.restored);
      setSelected(null);
      onOpenChange(false);
      onRestored();
    } catch (error) {
      if (error instanceof ClientApiError) {
        const messages = dict.errors as Record<string, string>;
        toast.error(messages[error.code] ?? error.message);
      } else {
        toast.error(dict.common.unexpectedError);
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setSelected(null);
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{selected ? dict.workspace.restoreTitle : dict.workspace.versionsTitle}</DialogTitle>
          <DialogDescription>
            {selected ? dict.workspace.restoreBody : dict.workspace.versionsBody}
          </DialogDescription>
        </DialogHeader>

        {selected ? (
          <div className="mt-5">
            <div className="flex items-center gap-3 rounded-xl border border-line bg-canvas/60 p-3.5">
              <span className="grid size-9 place-items-center rounded-full bg-ink text-[11px] font-medium tabular-nums text-canvas">
                {selected.number}
              </span>
              <div className="min-w-0">
                <p className="text-[12.5px] font-medium">{versionTitle(selected, dict)}</p>
                <p className="text-[10.5px] text-muted">
                  {formatDateTime(selected.createdAt, locale)}
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setSelected(null)} disabled={pending}>
                {dict.common.cancel}
              </Button>
              <Button onClick={() => void restore()} disabled={pending}>
                {pending ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <RotateCcw aria-hidden="true" />
                )}
                {pending ? dict.workspace.restoring : dict.workspace.restoreCta}
              </Button>
            </DialogFooter>
          </div>
        ) : versions.length === 0 ? (
          <p className="mt-6 rounded-xl border border-dashed border-line px-4 py-8 text-center text-[12px] text-muted">
            {dict.workspace.noVersions}
          </p>
        ) : (
          <ol className="mt-5 max-h-[26rem] space-y-2 overflow-y-auto pe-1">
            {versions.map((version, index) => (
              <li
                key={version.id}
                className="group flex items-start gap-3 rounded-xl border border-line bg-surface p-3 transition-colors hover:border-line-strong"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink/[0.05] text-[11px] font-medium tabular-nums">
                  {version.number}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-[12.5px] font-medium">{versionTitle(version, dict)}</p>
                    {index === 0 ? (
                      <Badge variant="accent" className="text-[9px]">
                        {dict.workspace.latest}
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-muted">
                    {version.summary || dict.workspace.versionNumber.replace("{n}", String(version.number))}
                  </p>
                  <p className="mt-1 text-[10px] text-muted/80">
                    {formatDateTime(version.createdAt, locale)}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="shrink-0"
                  onClick={() => setSelected(version)}
                >
                  <RotateCcw aria-hidden="true" />
                  <span className="hidden sm:inline">{dict.common.restore}</span>
                  <ArrowUpRight className="size-3 flip-x sm:hidden" aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ol>
        )}
        {!selected ? (
          <div className="mt-3 flex items-center gap-1.5 text-[10.5px] text-muted">
            <History className="size-3" aria-hidden="true" />
            {dict.workspace.versionsBody}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
