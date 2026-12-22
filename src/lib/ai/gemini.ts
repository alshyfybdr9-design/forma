import "server-only";

import { z } from "zod";
import { Agent } from "undici";
import { AppError, isAppError } from "@/lib/errors";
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
const TIMEOUT_MS = 10 * 60 * 1000;
const ATTEMPT_TIMEOUT_MS = 2 * 60 * 1000;
// Ordered by reliability. The lightweight Flash-Lite models answer quickly,
// while the larger Flash models can stall for minutes before replying.
const FALLBACK_MODELS = [
  "gemini-3.1-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.5-flash",
  "gemini-3.8-flash",
] as const;

const dispatcher = new Agent({
  headersTimeout: 10 * 60 * 1000,
  bodyTimeout: 10 * 60 * 1000,
});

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

type GeminiRole = "user" | "model";

type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } }
  | { functionCall: { name: string; args?: Record<string, unknown> } };

function sanitizeSchema(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sanitizeSchema);
  if (!value || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    // Gemini function declarations reject some JSON Schema fields.
    if (
      key === "additionalProperties" ||
      key === "minItems" ||
      key === "maxItems"
    ) {
      continue;
    }
    out[key] = sanitizeSchema(val);
  }
  return out;
}

type GeminiContent = {
  role: GeminiRole;
  parts: GeminiPart[];
};

type GeminiCandidate = {
  content?: { role?: string; parts?: GeminiPart[] };
  finishReason?: string;
};

type GeminiResponse = {
  candidates?: GeminiCandidate[];
  error?: { code?: number; message?: string; status?: string };
};

function toContents(messages: ChatTurn[]): GeminiContent[] {
  const cleaned = messages
    .filter((message) => message.content.trim().length > 0 || (message.images?.length ?? 0) > 0)
    .slice(-16)
    .map((message) => {
      const parts: GeminiPart[] = [];
      const text = message.content.slice(0, 12_000);
      if (text.trim()) parts.push({ text });
      if (message.role === "user" && message.images?.length) {
        for (const image of message.images.slice(0, 4)) {
          parts.push({ inlineData: { mimeType: image.mimeType, data: image.data } });
        }
      }
      if (parts.length === 0) parts.push({ text: "" });
      return {
        role: (message.role === "assistant" ? "model" : "user") as GeminiRole,
        parts,
      };
    });

  if (cleaned.length === 0 || cleaned[cleaned.length - 1]?.role !== "user") {
    throw new AppError("INVALID_INPUT", "A user request is required.", 400);
  }
  return cleaned;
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

function parseToolInput<T>(response: GeminiResponse, toolName: string, schema: z.ZodType<T>): T {
  const candidate = response.candidates?.[0];
  if (candidate?.finishReason === "MAX_TOKENS") {
    throw new AppError(
      "AI_INVALID_OUTPUT",
      "The generated website was cut off before it finished. Please try again.",
      502,
    );
  }
  if (candidate?.finishReason === "SAFETY" || candidate?.finishReason === "RECITATION") {
    throw new AppError(
      "AI_FAILED",
      "The request could not be completed by the AI provider.",
      502,
    );
  }

  const parts = candidate?.content?.parts ?? [];
  const call = parts.find(
    (part): part is { functionCall: { name: string; args?: Record<string, unknown> } } =>
      "functionCall" in part && part.functionCall?.name === toolName,
  );

  if (!call) {
    throw new AppError(
      "AI_INVALID_OUTPUT",
      "The model did not return a structured result. Please try again.",
      502,
    );
  }

  const parsed = schema.safeParse(call.functionCall.args ?? {});
  if (!parsed.success) {
    throw new AppError(
      "AI_INVALID_OUTPUT",
      "The model returned incomplete files. Please try again.",
      502,
    );
  }
  return parsed.data;
}

export class GeminiProvider implements AIProvider {
  readonly id = "gemini";
  private readonly apiKey: string;
  private readonly model: string;

  constructor(config: { apiKey: string; model: string }) {
    this.apiKey = config.apiKey;
    this.model = config.model;
  }

  private get models(): string[] {
    const configured = this.model;
    const preferred =
      !configured || configured === "gemini-flash-latest"
        ? FALLBACK_MODELS[0]
        : configured;
    return [preferred, ...FALLBACK_MODELS.filter((model) => model !== preferred)];
  }

  /**
   * Calls Gemini with a forced tool schema and tries each configured model in
   * turn. A slow, overloaded, or malformed attempt falls through to the next
   * model instead of leaving the request hanging.
   */
  private async structuredCall<T>(input: {
    system: string;
    contents: GeminiContent[];
    tool: typeof CREATE_WEBSITE_TOOL | typeof APPLY_CHANGES_TOOL;
    schema: z.ZodType<T>;
    signal?: AbortSignal;
  }): Promise<T> {
    const { signal } = input;
    const payload = JSON.stringify({
      systemInstruction: { parts: [{ text: input.system }] },
      contents: input.contents,
      tools: [
        {
          functionDeclarations: [
            {
              name: input.tool.name,
              description: input.tool.description,
              parameters: sanitizeSchema(input.tool.input_schema),
            },
          ],
        },
      ],
      toolConfig: {
        functionCallingConfig: {
          mode: "ANY",
          allowedFunctionNames: [input.tool.name],
        },
      },
      generationConfig: {
        maxOutputTokens: MAX_TOKENS,
        temperature: 0.7,
      },
    });

    const overall = new AbortController();
    const overallTimer = setTimeout(() => overall.abort(), TIMEOUT_MS);
    const onAbort = () => overall.abort();
    signal?.addEventListener("abort", onAbort, { once: true });
    let lastError: AppError | null = null;

    try {
      for (const model of this.models) {
        if (signal?.aborted) {
          throw new AppError("ABORTED", "The request was stopped.", 499);
        }
        if (overall.signal.aborted) break;

        const attempt = new AbortController();
        const attemptTimer = setTimeout(() => attempt.abort(), ATTEMPT_TIMEOUT_MS);
        const onOverallAbort = () => attempt.abort();
        overall.signal.addEventListener("abort", onOverallAbort, { once: true });

        try {
          const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
          const response = await fetch(endpoint, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": this.apiKey,
            },
            body: payload,
            signal: attempt.signal,
            // @ts-expect-error Node/undici dispatcher is not in DOM fetch types.
            dispatcher,
          });

          const raw = (await response.json().catch(() => null)) as GeminiResponse | null;
          if (!response.ok || !raw) {
            const message = raw?.error?.message ?? `Gemini request failed (${response.status}).`;
            console.error("[forma] gemini error", { model, status: response.status, message });
            lastError = new AppError(
              "AI_FAILED",
              response.status === 429 || response.status === 503
                ? "The AI provider is busy right now. Wait a moment and try again."
                : "The AI request could not be completed. Please try again.",
              response.status === 429 ? 429 : 502,
            );
            continue;
          }

          try {
            return parseToolInput(raw, input.tool.name, input.schema);
          } catch (error) {
            if (!isAppError(error)) throw error;
            console.error("[forma] gemini invalid output", { model, code: error.code });
            lastError = error;
          }
        } catch (error) {
          if (signal?.aborted) {
            throw new AppError("ABORTED", "The request was stopped.", 499);
          }
          if (error instanceof AppError) throw error;
          if (overall.signal.aborted) {
            lastError = new AppError("AI_FAILED", "The AI request took too long. Please try again.", 502);
            break;
          }
          console.error("[forma] gemini attempt failed", {
            model,
            error: error instanceof Error ? error.message : String(error),
          });
          lastError = new AppError("AI_FAILED", "The AI request could not be completed. Please try again.", 502);
        } finally {
          clearTimeout(attemptTimer);
          overall.signal.removeEventListener("abort", onOverallAbort);
        }
      }

      throw lastError ?? new AppError("AI_FAILED", "The AI request could not be completed. Please try again.", 502);
    } finally {
      clearTimeout(overallTimer);
      signal?.removeEventListener("abort", onAbort);
    }
  }

  async generate(input: GenerateInput): Promise<GenerateOutput> {
    const contents = toContents(input.messages);
    const result = await this.structuredCall({
      system: `${GENERATION_SYSTEM_PROMPT}\n\n${languageInstruction(input.locale)}`,
      contents,
      tool: CREATE_WEBSITE_TOOL,
      schema: generateSchema,
      signal: input.signal,
    });
    return {
      name: result.name?.trim() || undefined,
      summary: result.summary.trim(),
      files: result.files,
    };
  }

  async edit(input: EditInput): Promise<EditOutput> {
    const messages = toContents(input.messages);
    const context = currentFilesContext(input.files);
    const last = messages[messages.length - 1]!;
    const userText = last.parts
      .filter((part): part is { text: string } => "text" in part)
      .map((part) => part.text)
      .join("\n");

    const withContext: GeminiContent[] = [
      ...messages.slice(0, -1),
      {
        role: "user",
        parts: [
          {
            text: [
              "<project_files>",
              context,
              "</project_files>",
              "",
              "<request>",
              userText.slice(0, 12_000),
              "</request>",
              "",
              "Edit the website using the apply_changes tool.",
            ].join("\n"),
          },
        ],
      },
    ];

    const result = await this.structuredCall({
      system: `${EDIT_SYSTEM_PROMPT}\n\n${languageInstruction(input.locale)}`,
      contents: withContext,
      tool: APPLY_CHANGES_TOOL,
      schema: editSchema,
      signal: input.signal,
    });
    return {
      summary: result.summary.trim(),
      upserts: result.upserts,
      deletes: result.deletes,
    };
  }
}
