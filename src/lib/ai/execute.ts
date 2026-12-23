import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError, isAppError } from "@/lib/errors";
import { applyFileChanges, validateSiteFiles } from "@/lib/files/validate";
import type { SiteFileMap } from "@/lib/files/types";
import { spendCredits, refundCredits } from "@/lib/credits";
import { creditsForEdit, creditsForGeneration } from "@/lib/plans";
import type { Database, MessageRow, ProjectRow } from "@/lib/supabase/types";
import { getAIProvider } from "./index";
import type { AIProvider, ChatTurn } from "./types";
import {
  commitProjectFiles,
} from "@/lib/projects/service";
import {
  getConversation,
  getMessages,
  getProjectFiles,
  insertMessage,
  type ProjectBundle,
} from "@/lib/projects/repository";
import { brandProfileToPrompt, getBrandProfile } from "@/lib/brand/service";

type Client = SupabaseClient<Database>;

export type OperationMode = "generate" | "edit";

export type OperationEvent =
  | { type: "status"; mode: OperationMode; status: "planning" | "writing" | "saving" }
  | {
      type: "done";
      mode: OperationMode;
      summary: string;
      versionNumber: number;
      balance: number;
      fileCount: number;
    };

export type RunOperationInput = {
  supabase: Client;
  project: ProjectRow;
  userId: string;
  prompt?: string;
  locale: "ar" | "en";
  signal?: AbortSignal;
  emit: (event: OperationEvent) => void;
  provider?: AIProvider;
};

const STALE_LOCK_MS = 12 * 60 * 1000;

/**
 * Onboarding messages keep the owner-facing summary in content and the
 * server-composed generation prompt in metadata.prompt. Legacy and regular
 * chat messages use content directly.
 */
function messagePrompt(message: Pick<MessageRow, "content" | "metadata"> | undefined): string {
  if (!message) return "";
  const meta = (message.metadata ?? {}) as Record<string, unknown>;
  const stored = meta.prompt;
  return typeof stored === "string" && stored.trim() ? stored.trim() : message.content;
}

function toChatTurns(messages: MessageRow[]): ChatTurn[] {
  return messages
    .filter((message) => message.role === "user" || message.role === "assistant")
    .slice(-16)
    .map((message) => {
      const meta = (message.metadata ?? {}) as Record<string, unknown>;
      const rawImages = Array.isArray(meta.images) ? meta.images : [];
      const images = rawImages
        .filter((img): img is { mimeType: string; data: string; label?: string } => {
          if (!img || typeof img !== "object") return false;
          const r = img as Record<string, unknown>;
          return typeof r.mimeType === "string" && typeof r.data === "string";
        })
        .slice(0, 4)
        .map((img) => ({ mimeType: img.mimeType, data: img.data, label: img.label }));
      return {
        role: message.role as ChatTurn["role"],
        content: messagePrompt(message),
        ...(images.length > 0 ? { images } : {}),
      };
    });
}

function safeEmit(emit: RunOperationInput["emit"], event: OperationEvent): void {
  try {
    emit(event);
  } catch (error) {
    console.error("[forma] stream emit failed", error);
  }
}

function isStale(project: ProjectRow): boolean {
  if (!project.is_generating) return false;
  if (!project.generation_started_at) return true;
  return Date.now() - new Date(project.generation_started_at).getTime() > STALE_LOCK_MS;
}

async function acquireLock(input: RunOperationInput): Promise<void> {
  const update = {
    is_generating: true,
    generation_started_at: new Date().toISOString(),
    status: "generating" as const,
  };

  const { data, error } = await input.supabase
    .from("projects")
    .update(update)
    .eq("id", input.project.id)
    .eq("user_id", input.userId)
    .eq("is_generating", false)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new AppError("PROJECT_BUSY", "The project is busy. Try again.", 409);
  }
  if (data) return;

  if (!isStale(input.project)) {
    throw new AppError(
      "ALREADY_RUNNING",
      "An operation is already running for this project.",
      409,
    );
  }

  const staleIso = new Date(Date.now() - STALE_LOCK_MS).toISOString();
  let recovery = input.supabase
    .from("projects")
    .update(update)
    .eq("id", input.project.id)
    .eq("user_id", input.userId)
    .eq("is_generating", true);

  recovery = input.project.generation_started_at
    ? recovery.lt("generation_started_at", staleIso)
    : recovery.is("generation_started_at", null);

  const { data: recovered, error: recoveryError } = await recovery
    .select("id")
    .maybeSingle();

  if (recoveryError || !recovered) {
    throw new AppError(
      "ALREADY_RUNNING",
      "An operation is already running for this project.",
      409,
    );
  }
}

async function releaseLock(
  input: RunOperationInput,
  status: ProjectRow["status"],
): Promise<void> {
  const { error } = await input.supabase
    .from("projects")
    .update({
      is_generating: false,
      generation_started_at: null,
      status,
    })
    .eq("id", input.project.id)
    .eq("user_id", input.userId);
  if (error) {
    console.error("[forma] could not release project lock", error.message);
  }
}

/**
 * Runs a generation or edit with credits, a project lock, validation, and a
 * refund on every failure path. The caller streams the emitted events.
 */
export async function runProjectOperation(input: RunOperationInput): Promise<void> {
  const files = await getProjectFiles(input.supabase, input.project.id);
  const mode: OperationMode = Object.keys(files).length > 0 ? "edit" : "generate";
  const hasFiles = mode === "edit";
  const previousStatus = input.project.status;
  const provider = input.provider ?? getAIProvider();
  const cost = mode === "generate" ? creditsForGeneration() : creditsForEdit();

  const conversation = await getConversation(input.supabase, input.project.id);
  if (!conversation) {
    throw new AppError("PROJECTS_FAILED", "The conversation is not ready.", 500);
  }

  const before = await getMessages(input.supabase, conversation.id);
  const requestedPrompt = input.prompt?.trim();
  if (requestedPrompt && requestedPrompt.length > 2000) {
    throw new AppError("INVALID_INPUT", "Requests are limited to 2000 characters.", 400);
  }

  let prompt = requestedPrompt;
  if (!prompt) {
    const lastUser = [...before].reverse().find((message) => message.role === "user");
    prompt = messagePrompt(lastUser);
  }
  if (!prompt) {
    throw new AppError("INVALID_INPUT", "Write a request first.", 400);
  }

  await acquireLock(input);

  let spent = 0;
  let committed = false;

  try {
    safeEmit(input.emit, { type: "status", mode, status: "planning" });

    const spend = await spendCredits(input.supabase, {
      projectId: input.project.id,
      amount: cost,
      description: mode === "generate" ? "Website generation" : "Website edit",
      metadata: { mode },
    });
    spent = cost;

    let messages = before;
    if (requestedPrompt) {
      const saved = await insertMessage(input.supabase, {
        conversationId: conversation.id,
        role: "user",
        content: requestedPrompt,
        metadata: { kind: mode },
      });
      messages = [...before, saved];
    }

    safeEmit(input.emit, { type: "status", mode, status: "writing" });

    if (input.signal?.aborted) {
      throw new AppError("ABORTED", "The request was stopped.", 499);
    }

    let summary: string;
    let versionNumber: number;
    let fileCount: number;

    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    const useBrand = !((lastUser?.metadata as Record<string, unknown> | undefined)?.useBrand === false);
    const brand = useBrand ? brandProfileToPrompt(await getBrandProfile(input.supabase, input.userId)) : null;
    const turns = toChatTurns(messages);
    if (brand) {
      for (let i = turns.length - 1; i >= 0; i--) {
        const turn = turns[i];
        if (turn && turn.role === "user") {
          turns[i] = { ...turn, content: `${turn.content}\n\n${brand}` };
          break;
        }
      }
    }

    if (mode === "generate") {
      const generated = await provider.generate({
        messages: turns,
        locale: input.locale,
        signal: input.signal,
      });
      const validated = validateSiteFiles(generated.files);
      summary = generated.summary;

      safeEmit(input.emit, { type: "status", mode, status: "saving" });
      versionNumber = await commitProjectFiles({
        supabase: input.supabase,
        projectId: input.project.id,
        upserts: validated.files,
        deletes: [],
        label: "Initial generation",
        summary,
        metadata: { kind: "generation", credits: cost },
      });
      fileCount = validated.files.length;
    } else {
      const edited = await provider.edit({
        messages: turns,
        locale: input.locale,
        files: toFileMap(files),
        signal: input.signal,
      });
      const applied = applyFileChanges(files, {
        upserts: edited.upserts,
        deletes: edited.deletes,
        summary: edited.summary,
      });
      summary = edited.summary;

      safeEmit(input.emit, { type: "status", mode, status: "saving" });
      versionNumber = await commitProjectFiles({
        supabase: input.supabase,
        projectId: input.project.id,
        upserts: applied.upserts,
        deletes: applied.deletes,
        label: "Edit",
        summary,
        metadata: { kind: "edit", credits: cost },
      });
      fileCount = applied.files.length;
    }

    committed = true;

    try {
      await insertMessage(input.supabase, {
        conversationId: conversation.id,
        role: "assistant",
        content: summary,
        metadata: { kind: "result", versionNumber },
      });
    } catch (error) {
      console.error("[forma] could not save assistant message", error);
    }

    safeEmit(input.emit, {
      type: "done",
      mode,
      summary,
      versionNumber,
      balance: spend.balance,
      fileCount,
    });
  } catch (error) {
    let refunded = false;
    if (spent > 0 && !committed) {
      refunded = await refundCredits({
        userId: input.userId,
        amount: spent,
        projectId: input.project.id,
        description: "Refunded failed website operation",
        metadata: { reason: isAppError(error) ? error.code : "unknown" },
      });
    }

    const base = isAppError(error)
      ? error
      : new AppError("AI_FAILED", "The request could not be completed. Please try again.", 502);
    throw new AppError(base.code, base.message, base.status, {
      ...(typeof base.details === "object" && base.details !== null
        ? (base.details as Record<string, unknown>)
        : {}),
      charged: spent > 0 && !committed && !refunded,
      refunded: spent > 0 && !committed && refunded,
    });
  } finally {
    const status: ProjectRow["status"] = committed
      ? previousStatus === "published"
        ? "published"
        : "draft"
      : hasFiles
        ? previousStatus === "published"
          ? "published"
          : "draft"
        : "error";
    await releaseLock(input, status);
  }
}

/**
 * File maps are stored as plain objects; this indirection keeps the AI layer
 * independent from the storage shape.
 */
function toFileMap(files: SiteFileMap): SiteFileMap {
  return files;
}

export type { ProjectBundle };
