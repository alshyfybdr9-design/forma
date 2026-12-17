"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, Globe2, Loader2 } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ClientApiError, parseApiError } from "@/lib/client-api";
import { clientSlug } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n/dictionaries/ar";
import type { ProjectPublicationRow } from "@/lib/supabase/types";
import type { WorkspacePublication } from "./types";

function toPublication(row: ProjectPublicationRow): WorkspacePublication {
  return {
    id: row.id,
    slug: row.slug,
    url: row.url,
    status: row.status,
    publishedAt: row.published_at,
  };
}

export function PublishDialog({
  open,
  onOpenChange,
  projectId,
  projectName,
  publication,
  dict,
  onUpdated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  projectName: string;
  publication: WorkspacePublication | null;
  dict: Dictionary;
  onUpdated: (publication: WorkspacePublication) => void;
}) {
  const [slug, setSlug] = useState(publication?.slug ?? clientSlug(projectName));
  const [pending, setPending] = useState<"publish" | "unpublish" | null>(null);
  const [copied, setCopied] = useState(false);
  const live = publication?.status === "published";

  function messageFor(error: unknown): string {
    if (error instanceof ClientApiError) {
      const messages = dict.errors as Record<string, string>;
      return messages[error.code] ?? error.message;
    }
    return dict.workspace.publishFailed;
  }

  async function publish() {
    setPending("publish");
    try {
      const response = await fetch(`/api/projects/${projectId}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: slug.trim() || undefined }),
      });
      if (!response.ok) throw await parseApiError(response);
      const data = (await response.json()) as { publication: ProjectPublicationRow };
      onUpdated(toPublication(data.publication));
      toast.success(dict.workspace.publishedTitle);
    } catch (error) {
      toast.error(messageFor(error));
    } finally {
      setPending(null);
    }
  }

  async function unpublish() {
    setPending("unpublish");
    try {
      const response = await fetch(`/api/projects/${projectId}/publish`, {
        method: "DELETE",
      });
      if (!response.ok) throw await parseApiError(response);
      if (publication) onUpdated({ ...publication, status: "unpublished" });
      toast.success(dict.workspace.draft);
    } catch (error) {
      toast.error(messageFor(error));
    } finally {
      setPending(null);
    }
  }

  async function copyLink() {
    if (!publication) return;
    try {
      await navigator.clipboard.writeText(publication.url);
      setCopied(true);
      toast.success(dict.common.copiedLink);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error(dict.common.networkError);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{live ? dict.workspace.publishedTitle : dict.workspace.publishTitle}</DialogTitle>
          <DialogDescription>
            {live ? dict.workspace.publishedBody : dict.workspace.publishBody}
          </DialogDescription>
        </DialogHeader>

        {live && publication ? (
          <div className="mt-5 rounded-2xl border border-success/20 bg-success/[0.06] p-4">
            <div className="flex items-center gap-2 text-[12px] font-medium text-success">
              <Globe2 className="size-3.5" aria-hidden="true" />
              {dict.workspace.published}
              <Badge variant="success" className="ms-auto text-[9px]">
                {dict.workspace.providerInternal}
              </Badge>
            </div>
            <div className="mt-3 flex items-center gap-1.5">
              <Input
                value={publication.url}
                readOnly
                dir="ltr"
                className="h-9 bg-surface font-mono text-[11px]"
              />
              <Button
                type="button"
                variant="outline"
                size="iconSm"
                onClick={() => void copyLink()}
                aria-label={dict.workspace.copyLink}
              >
                {copied ? (
                  <Check className="text-success" aria-hidden="true" />
                ) : (
                  <Copy aria-hidden="true" />
                )}
              </Button>
              <Button asChild variant="outline" size="iconSm" aria-label={dict.workspace.viewLive}>
                <a href={publication.url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink aria-hidden="true" />
                </a>
              </Button>
            </div>
          </div>
        ) : null}

        <div className="mt-5 space-y-1.5">
          <Label htmlFor="publish-slug">{dict.workspace.publishSlug}</Label>
          <div className="flex items-stretch rounded-xl border border-line bg-surface focus-within:border-ink/30 focus-within:ring-2 focus-within:ring-accent/40">
            <span className="flex items-center border-e border-line px-3 text-[11px] text-muted" dir="ltr">
              /s/
            </span>
            <input
              id="publish-slug"
              value={slug}
              onChange={(event) =>
                setSlug(
                  event.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9-]+/g, "-")
                    .slice(0, 48),
                )
              }
              placeholder="my-website"
              dir="ltr"
              className="h-10 min-w-0 flex-1 bg-transparent px-3 font-mono text-[12px] outline-none placeholder:text-muted/60"
            />
          </div>
          <p className="text-[11px] text-muted">{dict.workspace.publishSlugHint}</p>
        </div>

        <div className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-line bg-canvas/60 px-3 py-2.5">
          <div>
            <p className="text-[11.5px] font-medium">{dict.workspace.customDomain}</p>
            <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">
              {dict.workspace.customDomainBody}
            </p>
          </div>
          <Badge variant="outline" className="shrink-0 text-[9px]">
            {dict.workspace.notConfigured}
          </Badge>
        </div>

        <DialogFooter className="sm:justify-between">
          <div>
            {live ? (
              <Button
                type="button"
                variant="ghost"
                className="text-danger hover:bg-danger-soft hover:text-danger"
                onClick={() => void unpublish()}
                disabled={pending !== null}
              >
                {pending === "unpublish" ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : null}
                {dict.workspace.unpublish}
              </Button>
            ) : null}
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {dict.common.close}
            </Button>
            <Button type="button" onClick={() => void publish()} disabled={pending !== null}>
              {pending === "publish" ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Globe2 aria-hidden="true" />
              )}
              {live ? dict.workspace.republishCta : dict.workspace.publishCta}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
