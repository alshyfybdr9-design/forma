import { describe, expect, it } from "vitest";
import { getTranscribeModels } from "@/lib/env";
import { AppError } from "@/lib/errors";
import {
  ALLOWED_AUDIO_MIME_TYPES,
  MAX_AUDIO_BYTES,
  MAX_TRANSCRIPT_CHARS,
  estimateBase64Bytes,
  extractTranscriptText,
  normalizeAudioMimeType,
  parseAudioPayload,
} from "@/lib/voice";

const VALID_BASE64 = Buffer.alloc(400, 7).toString("base64");

function catchAppError(fn: () => unknown): AppError {
  try {
    fn();
  } catch (error) {
    if (error instanceof AppError) return error;
    throw error;
  }
  throw new Error("Expected function to throw an AppError.");
}

describe("getTranscribeModels", () => {
  it("prefers fast flash-lite models for voice notes", () => {
    const previous = process.env.GEMINI_TRANSCRIBE_MODEL;
    delete process.env.GEMINI_TRANSCRIBE_MODEL;
    try {
      const models = getTranscribeModels();
      expect(models[0]).toBe("gemini-3.1-flash-lite");
      expect(models).not.toContain("gemini-3.8-flash");
      expect(new Set(models).size).toBe(models.length);
    } finally {
      if (previous === undefined) delete process.env.GEMINI_TRANSCRIBE_MODEL;
      else process.env.GEMINI_TRANSCRIBE_MODEL = previous;
    }
  });

  it("lets GEMINI_TRANSCRIBE_MODEL override the first choice", () => {
    const previous = process.env.GEMINI_TRANSCRIBE_MODEL;
    process.env.GEMINI_TRANSCRIBE_MODEL = "gemini-custom-transcribe";
    try {
      const models = getTranscribeModels();
      expect(models[0]).toBe("gemini-custom-transcribe");
      expect(models).toContain("gemini-3.1-flash-lite");
    } finally {
      if (previous === undefined) delete process.env.GEMINI_TRANSCRIBE_MODEL;
      else process.env.GEMINI_TRANSCRIBE_MODEL = previous;
    }
  });
});

describe("normalizeAudioMimeType", () => {
  it("accepts supported types regardless of case or parameters", () => {
    expect(normalizeAudioMimeType("audio/webm;codecs=opus")).toBe("audio/webm");
    expect(normalizeAudioMimeType(" AUDIO/MP4 ")).toBe("audio/mp4");
    for (const mime of ALLOWED_AUDIO_MIME_TYPES) {
      expect(normalizeAudioMimeType(mime)).toBe(mime);
    }
  });

  it("rejects unsupported or non-string values", () => {
    expect(normalizeAudioMimeType("audio/flac")).toBeNull();
    expect(normalizeAudioMimeType("video/mp4")).toBeNull();
    expect(normalizeAudioMimeType(null)).toBeNull();
    expect(normalizeAudioMimeType(123)).toBeNull();
  });
});

describe("parseAudioPayload", () => {
  it("accepts raw base64 and data URLs and estimates byte length", () => {
    const raw = parseAudioPayload({ mimeType: "audio/webm;codecs=opus", data: VALID_BASE64 });
    expect(raw.mimeType).toBe("audio/webm");
    expect(raw.byteLength).toBe(400);
    expect(estimateBase64Bytes(VALID_BASE64)).toBe(400);

    const dataUrl = parseAudioPayload({
      mimeType: "audio/mpeg",
      data: `data:audio/mpeg;base64,${VALID_BASE64}`,
    });
    expect(dataUrl.byteLength).toBe(400);
  });

  it("rejects missing, malformed or unsupported payloads", () => {
    expect(catchAppError(() => parseAudioPayload(null)).code).toBe("INVALID_AUDIO");
    expect(catchAppError(() => parseAudioPayload({ mimeType: "audio/flac", data: VALID_BASE64 })).code).toBe(
      "UNSUPPORTED_AUDIO",
    );
    expect(catchAppError(() => parseAudioPayload({ mimeType: "audio/webm", data: "not base64!!" })).code).toBe(
      "INVALID_AUDIO",
    );
    expect(catchAppError(() => parseAudioPayload({ mimeType: "audio/webm", data: "data:audio/webm" })).code).toBe(
      "INVALID_AUDIO",
    );
  });

  it("rejects clips that are too short or too large", () => {
    const short = Buffer.alloc(32, 1).toString("base64");
    expect(catchAppError(() => parseAudioPayload({ mimeType: "audio/webm", data: short })).code).toBe(
      "INVALID_AUDIO",
    );

    const big = Buffer.alloc(MAX_AUDIO_BYTES + 3, 1).toString("base64");
    const error = catchAppError(() => parseAudioPayload({ mimeType: "audio/wav", data: big }));
    expect(error.code).toBe("AUDIO_TOO_LARGE");
    expect(error.status).toBe(413);
  });
});

describe("extractTranscriptText", () => {
  it("joins text parts, strips code fences and trims", () => {
    const text = extractTranscriptText({
      candidates: [
        {
          content: {
            parts: [{ text: "```\nمرحبا يا هلا\n```" }, { text: "عندنا مقهى في الرياض" }],
          },
        },
      ],
    });
    expect(text).toBe("مرحبا يا هلا\nعندنا مقهى في الرياض");
  });

  it("returns an empty string for missing candidates and caps long transcripts", () => {
    expect(extractTranscriptText(null)).toBe("");
    expect(extractTranscriptText({})).toBe("");
    expect(extractTranscriptText({ candidates: [] })).toBe("");
    const long = extractTranscriptText({
      candidates: [{ content: { parts: [{ text: "ن".repeat(MAX_TRANSCRIPT_CHARS + 50) }] } }],
    });
    expect(long.length).toBe(MAX_TRANSCRIPT_CHARS);
  });
});
