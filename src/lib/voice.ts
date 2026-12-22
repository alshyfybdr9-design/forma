import { AppError } from "@/lib/errors";

export const ALLOWED_AUDIO_MIME_TYPES = [
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
  "audio/mpeg",
  "audio/wav",
  "audio/x-wav",
  "audio/x-m4a",
  "audio/m4a",
  "audio/aac",
] as const;

const ALLOWED_AUDIO_MIME_SET = new Set<string>(ALLOWED_AUDIO_MIME_TYPES);

export const MAX_AUDIO_BYTES = 6 * 1024 * 1024;
export const MIN_AUDIO_BYTES = 256;
export const MAX_TRANSCRIPT_CHARS = 1200;

export type AudioPayload = {
  mimeType: string;
  data: string;
  byteLength: number;
};

export function normalizeAudioMimeType(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.split(";")[0]?.trim().toLowerCase() ?? "";
  return ALLOWED_AUDIO_MIME_SET.has(normalized) ? normalized : null;
}

export function estimateBase64Bytes(value: string): number {
  if (!value) return 0;
  const padding = value.endsWith("==") ? 2 : value.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor((value.length * 3) / 4) - padding);
}

/**
 * Validates and normalizes the voice note payload sent by the browser.
 * Accepts raw base64 or a data: URL, and enforces type and size limits.
 */
export function parseAudioPayload(input: unknown): AudioPayload {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new AppError("INVALID_AUDIO", "A voice note is required.", 400);
  }
  const record = input as Record<string, unknown>;
  const mimeType = normalizeAudioMimeType(record.mimeType);
  if (!mimeType) {
    throw new AppError(
      "UNSUPPORTED_AUDIO",
      "This audio format is not supported. Record a new voice note or upload an MP3, M4A, WAV, or OGG file.",
      415,
    );
  }

  let data = typeof record.data === "string" ? record.data.trim() : "";
  if (data.toLowerCase().startsWith("data:")) {
    const comma = data.indexOf(",");
    if (comma < 0) {
      throw new AppError("INVALID_AUDIO", "The voice note could not be read.", 400);
    }
    data = data.slice(comma + 1);
  }
  data = data.replace(/\s+/g, "");
  if (
    data.length < 32 ||
    data.length % 4 === 1 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(data)
  ) {
    throw new AppError("INVALID_AUDIO", "The voice note could not be read.", 400);
  }

  const byteLength = estimateBase64Bytes(data);
  if (byteLength < MIN_AUDIO_BYTES) {
    throw new AppError("INVALID_AUDIO", "The voice note is too short. Try recording again.", 400);
  }
  if (byteLength > MAX_AUDIO_BYTES) {
    throw new AppError(
      "AUDIO_TOO_LARGE",
      "The voice note is too large. Record a shorter note or upload a file under 6 MB.",
      413,
    );
  }

  return { mimeType, data, byteLength };
}

type GeminiTextPart = { text?: unknown };

export function extractTranscriptText(response: unknown): string {
  if (!response || typeof response !== "object") return "";
  const candidates = (response as { candidates?: unknown }).candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return "";
  const first = candidates[0] as { content?: { parts?: unknown } } | undefined;
  const parts = first?.content?.parts;
  if (!Array.isArray(parts)) return "";
  const text = parts
    .map((part) => {
      if (!part || typeof part !== "object") return "";
      const value = (part as GeminiTextPart).text;
      return typeof value === "string" ? value : "";
    })
    .filter(Boolean)
    .join("\n")
    .trim();
  return text
    .replace(/```[a-zA-Z0-9_-]*\s*/g, "")
    .trim()
    .slice(0, MAX_TRANSCRIPT_CHARS);
}
