"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Copy,
  Globe2,
  Loader2,
  MoreHorizontal,
  Pencil,
  Trash2,
} from "lucide-react";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ClientApiError, parseApiError } from "@/lib/client-api";
import { formatShortDate } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n/dictionaries/ar";
import type { Locale } from "@/lib/i18n/config";
import type { ProjectRow } from "@/lib/supabase/types";

const PALETTES = [
  { bg: "#1d2118", ink: "#eef2df", accent: "#c9f36a", muted: "#8f977e" },
  { bg: "#f3e8d8", ink: "#2a2118", accent: "#b8612f", muted: "#8a7461" },
  { bg: "#e8edf0", ink: "#1c2a33", accent: "#3d7c8a", muted: "#6f8591" },
  { bg: "#2a1f2b", ink: "#f3e7f1", accent: "#e9a6cf", muted: "#a189a0" },
  { bg: "#f5f1e8", ink: "#232016", accent: "#475a2c", muted: "#8b8574" },
  { bg: "#1c2230", ink: "#e7ecf7", accent: "#f0c96a", muted: "#8792a8" },
];

function paletteFor(id: string) {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) {
    hash = (hash * 31 + id.charCodeAt(index)) >>> 0;
  }
  return PALETTES[hash % PALETTES.length] ?? PALETTES[0]!;
}

function errorMessage(dict: Dictionary, error: unknown): string {
  if (error instanceof ClientApiError) {
    const messages = dict.errors as Record<string, string>;
    return messages[error.code] ?? error.message;
  }
  return dict.common.unexpectedError;
}

export function ProjectCard({
  project,
  dict,
  locale,
}: {
  project: ProjectRow;
  dict: Dictionary;
  locale: Locale;
}) {
  const router = useRouter();
  const palette = paletteFor(project.id);
  const [dialog, setDialog] = useState<"rename" | "duplicate" | "delete" | null>(null);
  const [name, setName] = useState(project.name);
  const [confirmName, setConfirmName] = useState("");
  const [pending, setPending] = useState(false);
  const published = project.status === "published";

  async function run(
    request: () => Promise<Response>,
    success: string,
    after?: () => void,
  ) {
    setPending(true);
    try {
      const response = await request();
      if (!response.ok) throw await parseApiError(response);
      toast.success(success);
      setDialog(null);
      after?.();
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(dict, error));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="group flex flex-col overflow-hidden rounded-[24px] border border-line bg-white shadow-[0_1px_2px_rgba(22,18,63,.04)] transition-[box-shadow,transform,border-color] duration-300 hover:-translate-y-1 hover:border-[#cfc6ff] hover:shadow-[0_24px_50px_-28px_rgba(41,30,120,.35)]">
      <Link
        href={`/dashboard/projects/${project.id}`}
        className="relative block aspect-[16/10] overflow-hidden"
        aria-label={dict.dashboard.openProject}
      >
        <div
          className="absolute inset-0 transition-transform duration-500 group-hover:scale-[1.025]"
          style={{ backgroundColor: palette.bg, color: palette.ink }}
        >
          <div
            className="absolute inset-0 opacity-[0.16]"
            style={{
              backgroundImage: `radial-gradient(circle at 82% 12%, ${palette.accent}55, transparent 42%), radial-gradient(circle at 8% 92%, ${palette.accent}22, transparent 40%)`,
            }}
          />
          <div className="relative flex h-full flex-col justify-between p-[7%]">
            <div className="flex items-center justify-between">
              <span
                className="text-[10px] font-medium uppercase tracking-[0.28em] opacity-80"
                style={{ color: palette.ink }}
              >
                {project.name.split(/\s+/).slice(0, 2).join(" ")}
              </span>
              <span className="flex gap-1" aria-hidden="true">
                {[0, 1, 2].map((dot) => (
                  <span
                    key={dot}
                    className="size-1 rounded-full opacity-40"
                    style={{ backgroundColor: palette.ink }}
                  />
                ))}
              </span>
            </div>
            <div className="max-w-[80%]">
              <p
                className="font-serif text-[clamp(1.15rem,2.1vw,1.65rem)] leading-[1.05] tracking-[-0.02em]"
                style={{ color: palette.ink }}
              >
                {project.name}
              </p>
              <div className="mt-3 flex items-center gap-2" aria-hidden="true">
                <span
                  className="h-1.5 w-14 rounded-full opacity-70"
                  style={{ backgroundColor: palette.accent }}
                />
                <span
                  className="h-1 w-8 rounded-full opacity-25"
                  style={{ backgroundColor: palette.ink }}
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2" aria-hidden="true">
              {[0, 1, 2].map((block) => (
                <div
                  key={block}
                  className="rounded-md border p-2"
                  style={{
                    borderColor: `${palette.ink}20`,
                    backgroundColor: `${palette.ink}08`,
                  }}
                >
                  <span
                    className="block h-1 w-3/4 rounded-full opacity-30"
                    style={{ backgroundColor: palette.ink }}
                  />
                  <span
                    className="mt-1.5 block h-1 w-1/2 rounded-full opacity-15"
                    style={{ backgroundColor: palette.ink }}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="absolute start-3 top-3">
          <Badge
            variant={published ? "success" : "muted"}
            className="border-transparent bg-canvas/85 text-[10px] backdrop-blur"
          >
            {published ? (
              <Globe2 className="size-3" aria-hidden="true" />
            ) : (
              <span className="size-1.5 rounded-full bg-ink/40" aria-hidden="true" />
            )}
            {published ? dict.dashboard.statusPublished : dict.dashboard.statusDraft}
          </Badge>
        </div>
      </Link>

      <div className="flex flex-1 items-center justify-between gap-2 border-t border-line px-4 py-3">
        <div className="min-w-0">
          <Link
            href={`/dashboard/projects/${project.id}`}
            className="block truncate text-[13px] font-medium text-ink transition-colors hover:text-muted"
          >
            {project.name}
          </Link>
          <p className="mt-0.5 truncate text-[11px] text-muted">
            {dict.dashboard.lastModified} · {formatShortDate(project.updated_at, locale)}
          </p>
        </div>

        <div className="flex items-center gap-1">
          <Button asChild variant="ghost" size="iconSm" aria-label={dict.dashboard.openProject}>
            <Link href={`/dashboard/projects/${project.id}`}>
              <ArrowUpRight className="flip-x" aria-hidden="true" />
            </Link>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="iconSm"
                aria-label={dict.dashboard.projectMenu}
              >
                <MoreHorizontal aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onSelect={() => {
                  setName(project.name);
                  setDialog("rename");
                }}
              >
                <Pencil className="size-3.5" aria-hidden="true" />
                {dict.common.rename}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setDialog("duplicate")}>
                <Copy className="size-3.5" aria-hidden="true" />
                {dict.common.duplicate}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="danger"
                onSelect={() => {
                  setConfirmName("");
                  setDialog("delete");
                }}
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                {dict.common.delete}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <Dialog open={dialog === "rename"} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dict.dashboard.renameTitle}</DialogTitle>
            <DialogDescription>{dict.dashboard.renameBody}</DialogDescription>
          </DialogHeader>
          <form
            className="mt-5 space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (!name.trim() || pending) return;
              void run(
                () =>
                  fetch(`/api/projects/${project.id}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ name: name.trim() }),
                  }),
                dict.dashboard.renamed,
              );
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor={`rename-${project.id}`}>{dict.dashboard.renamePlaceholder}</Label>
              <Input
                id={`rename-${project.id}`}
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={120}
                autoFocus
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialog(null)}>
                {dict.common.cancel}
              </Button>
              <Button type="submit" disabled={pending || !name.trim()}>
                {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                {dict.common.save}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "duplicate"} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dict.dashboard.duplicateTitle}</DialogTitle>
            <DialogDescription>{dict.dashboard.duplicateBody}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>
              {dict.common.cancel}
            </Button>
            <Button
              disabled={pending}
              onClick={() =>
                void run(
                  () =>
                    fetch(`/api/projects/${project.id}/duplicate`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: "{}",
                    }),
                  dict.dashboard.duplicated,
                )
              }
            >
              {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              {dict.common.duplicate}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "delete"} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dict.dashboard.deleteTitle}</DialogTitle>
            <DialogDescription>{dict.dashboard.deleteBody}</DialogDescription>
          </DialogHeader>
          <form
            className="mt-5 space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (confirmName !== project.name || pending) return;
              void run(
                () => fetch(`/api/projects/${project.id}`, { method: "DELETE" }),
                dict.dashboard.deleted,
              );
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor={`delete-${project.id}`}>{dict.dashboard.deleteConfirmLabel}</Label>
              <Input
                id={`delete-${project.id}`}
                value={confirmName}
                onChange={(event) => setConfirmName(event.target.value)}
                placeholder={project.name}
                autoComplete="off"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialog(null)}>
                {dict.common.cancel}
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={pending || confirmName !== project.name}
              >
                {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                {dict.common.delete}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
