import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { byteLength } from "@/lib/files/validate";
import type { AIProvider, ChatTurn, EditInput, EditOutput, GenerateInput, GenerateOutput } from "./types";
import {
  APPLY_CHANGES_TOOL,
  CREATE_WEBSITE_TOOL,
  EDIT_SYSTEM_PROMPT,
  GENERATION_SYSTEM_PROMPT,
  languageInstruction,
} from "./prompts";

const MAX_CONTEXT_CHARS = 240_000;
const MAX_TOKENS = 32_000;

const siteFileSchema = z.object({
  path: z.string().min(1).max(120),
  content: z.string(),
});

const generateSchema = z.object({
  name: z.string().max(80).optional(),
  summary: z.string().min(1).max(800),
  files: z.array(siteFileSchema).min(1).max(12),
});

const editSchema = z.object({
  summary: z.string().min(1).max(800),
  upserts: z.array(siteFileSchema).max(8),
  deletes: z.array(z.string().max(120)).max(8),
});

function toApiMessages(messages: ChatTurn[]): Anthropic.Messages.MessageParam[] {
  const cleaned = messages
    .filter((message) => message.content.trim().length > 0)
    .slice(-16)
    .map((message) => ({
      role: message.role,
      content: message.content.slice(0, 12_000),
    }));

  if (cleaned.length === 0 || cleaned[cleaned.length - 1]?.role !== "user") {
    throw new AppError("INVALID_INPUT", "A user request is required.", 400);
  }
  return cleaned;
}

function parseToolInput<T>(
  message: Anthropic.Messages.Message,
  toolName: string,
  schema: z.ZodType<T>,
): T {
  const block = message.content.find(
    (item) => item.type === "tool_use" && item.name === toolName,
  );
  if (!block || block.type !== "tool_use") {
    throw new AppError(
      "AI_INVALID_OUTPUT",
      "The model did not return a structured result. Please try again.",
      502,
    );
  }

  const parsed = schema.safeParse(block.input);
  if (!parsed.success) {
    throw new AppError(
      "AI_INVALID_OUTPUT",
      "The model returned incomplete files. Please try again.",
      502,
    );
  }
  return parsed.data;
}

function assertComplete(message: Anthropic.Messages.Message): void {
  if (message.stop_reason === "max_tokens") {
    throw new AppError(
      "AI_INVALID_OUTPUT",
      "The generated website was cut off before it finished. Please try again.",
      502,
    );
  }
  if (message.stop_reason === "refusal") {
    throw new AppError(
      "AI_FAILED",
      "The request could not be completed by the AI provider.",
      502,
    );
  }
}

function currentFilesContext(files: Record<string, string>): string {
  const entries = Object.keys(files)
    .sort((a, b) => a.localeCompare(b))
    .map((path) => ({ path, content: files[path] }));
  const serialized = JSON.stringify(entries);
  if (byteLength(serialized) > MAX_CONTEXT_CHARS) {
    throw new AppError(
      "FILE_VALIDATION_FAILED",
      "This project is too large to edit in a single request. Try a smaller change or start a new project.",
      413,
    );
  }
  return serialized;
}

export class AnthropicProvider implements AIProvider {
  readonly id = "anthropic";
  private readonly client: Anthropic;
  private readonly model: string;

  constructor(config: { apiKey: string; model: string }) {
    this.client = new Anthropic({
      apiKey: config.apiKey,
      maxRetries: 2,
      timeout: 10 * 60 * 1000,
    });
    this.model = config.model;
  }

  private async run(
    system: string,
    messages: Anthropic.Messages.MessageParam[],
    tool: typeof CREATE_WEBSITE_TOOL | typeof APPLY_CHANGES_TOOL,
    name: string,
    signal?: AbortSignal,
  ): Promise<Anthropic.Messages.Message> {
    try {
      const stream = this.client.messages.stream(
        {
          model: this.model,
          max_tokens: MAX_TOKENS,
          system,
          messages,
          tools: [tool as unknown as Anthropic.Messages.Tool],
          tool_choice: { type: "tool", name },
        },
        { signal },
      );
      return await stream.finalMessage();
    } catch (error) {
      if (signal?.aborted) {
        throw new AppError("ABORTED", "The request was stopped.", 499);
      }
      if (error instanceof Anthropic.APIError) {
        console.error("[forma] anthropic error", error.status, error.message);
        throw new AppError(
          "AI_FAILED",
          error.status === 429
            ? "The AI provider is busy right now. Wait a moment and try again."
            : "The AI request could not be completed. Please try again.",
          error.status === 429 ? 429 : 502,
        );
      }
      console.error("[forma] anthropic request failed", error);
      throw new AppError(
        "AI_FAILED",
        "The AI request could not be completed. Please try again.",
        502,
      );
    }
  }

  async generate(input: GenerateInput): Promise<GenerateOutput> {
    const messages = toApiMessages(input.messages);
    const message = await this.run(
      `${GENERATION_SYSTEM_PROMPT}\n\n${languageInstruction(input.locale)}`,
      messages,
      CREATE_WEBSITE_TOOL,
      CREATE_WEBSITE_TOOL.name,
      input.signal,
    );
    assertComplete(message);
    const result = parseToolInput(message, CREATE_WEBSITE_TOOL.name, generateSchema);
    return {
      name: result.name?.trim() || undefined,
      summary: result.summary.trim(),
      files: result.files,
    };
  }

  async edit(input: EditInput): Promise<EditOutput> {
    const messages = toApiMessages(input.messages);
    const context = currentFilesContext(input.files);
    const last = messages[messages.length - 1]!;
    const userContent =
      typeof last.content === "string" ? last.content : "";

    const withContext: Anthropic.Messages.MessageParam[] = [
      ...messages.slice(0, -1),
      {
        role: "user",
        content: [
          "<project_files>",
          context,
          "</project_files>",
          "",
          "<request>",
          userContent.slice(0, 12_000),
          "</request>",
          "",
          "Edit the website using the apply_changes tool.",
        ].join("\n"),
      },
    ];

    const message = await this.run(
      `${EDIT_SYSTEM_PROMPT}\n\n${languageInstruction(input.locale)}`,
      withContext,
      APPLY_CHANGES_TOOL,
      APPLY_CHANGES_TOOL.name,
      input.signal,
    );
    assertComplete(message);
    const result = parseToolInput(message, APPLY_CHANGES_TOOL.name, editSchema);
    return {
      summary: result.summary.trim(),
      upserts: result.upserts,
      deletes: result.deletes,
    };
  }
}
