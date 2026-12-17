"use client";

import { useState } from "react";
import { AlertTriangle, Loader2, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ClientApiError, parseApiError } from "@/lib/client-api";
import type { Dictionary } from "@/lib/i18n/dictionaries/ar";

export function ProjectSettingsDialog({
  open,
  onOpenChange,
  projectId,
  initialName,
  initialDescription,
  dict,
  onSaved,
  onDeleted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  initialName: string;
  initialDescription: string;
  dict: Dictionary;
  onSaved: (name: string, description: string) => void;
  onDeleted: () => void;
}) {
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const [confirmName, setConfirmName] = useState("");
  const [pending, setPending] = useState<"save" | "delete" | null>(null);

  function messageFor(error: unknown): string {
    if (error instanceof ClientApiError) {
      const messages = dict.errors as Record<string, string>;
      return messages[error.code] ?? error.message;
    }
    return dict.common.unexpectedError;
  }

  async function save() {
    if (!name.trim()) return;
    setPending("save");
    try {
      const response = await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), description }),
      });
      if (!response.ok) throw await parseApiError(response);
      onSaved(name.trim(), description.trim());
      toast.success(dict.dashboard.renamed);
      onOpenChange(false);
    } catch (error) {
      toast.error(messageFor(error));
    } finally {
      setPending(null);
    }
  }

  async function remove() {
    if (confirmName !== initialName) return;
    setPending("delete");
    try {
      const response = await fetch(`/api/projects/${projectId}`, { method: "DELETE" });
      if (!response.ok) throw await parseApiError(response);
      toast.success(dict.dashboard.deleted);
      onOpenChange(false);
      onDeleted();
    } catch (error) {
      toast.error(messageFor(error));
      setPending(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{dict.workspace.settingsTitle}</DialogTitle>
          <DialogDescription>{dict.workspace.settingsBody}</DialogDescription>
        </DialogHeader>

        <form
          className="mt-5 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="settings-name">{dict.workspace.projectName}</Label>
            <Input
              id="settings-name"
              value={name}
              onChange={(event) => setName(event.target.value.slice(0, 120))}
              maxLength={120}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="settings-description">{dict.workspace.descriptionLabel}</Label>
            <Textarea
              id="settings-description"
              value={description}
              onChange={(event) => setDescription(event.target.value.slice(0, 2000))}
              placeholder={dict.workspace.descriptionPlaceholder}
              rows={3}
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={pending !== null || !name.trim()}>
              {pending === "save" ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Save aria-hidden="true" />
              )}
              {dict.workspace.saveSettings}
            </Button>
          </div>
        </form>

        <div className="mt-6 rounded-xl border border-danger/20 bg-danger-soft/40 p-4">
          <div className="flex items-center gap-2 text-[12px] font-medium text-danger">
            <AlertTriangle className="size-3.5" aria-hidden="true" />
            {dict.workspace.dangerZone}
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-ink/65">
            {dict.workspace.deleteConfirm}
          </p>
          <div className="mt-3 space-y-1.5">
            <Label htmlFor="settings-confirm" className="text-[11px]">
              {dict.dashboard.deleteConfirmLabel}
            </Label>
            <Input
              id="settings-confirm"
              value={confirmName}
              onChange={(event) => setConfirmName(event.target.value)}
              placeholder={initialName}
              autoComplete="off"
              className="h-9"
            />
          </div>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            className="mt-3"
            disabled={pending !== null || confirmName !== initialName}
            onClick={() => void remove()}
          >
            {pending === "delete" ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Trash2 aria-hidden="true" />
            )}
            {dict.workspace.deleteProject}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
