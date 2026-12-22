import "server-only";

import { Agent } from "undici";
import { AppError } from "@/lib/errors";
import { extractTranscriptText } from "@/lib/voice";

const OVERALL_TIMEOUT_MS = 75_000;
const ATTEMPT_TIMEOUT_MS = 40_000;

// Fallback models are only tried when the configured model fails or times out.
const FALLBACK_MODELS = [
  "gemini-3.1-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.5-flash",
  "gemini-3.8-flash",
] as const;

const TRANSCRIBE_PROMPT = `You are a precise Arabic speech-to-text assistant.
Transcribe the audio exactly as spoken in Arabic, preserving the speaker's dialect and wording. Do not summarize, answer, explain, translate, or add commentary. Return only the spoken text with natural Arabic punctuation and no markdown. If the audio has no clear speech, return an empty string.`;

const dispatcher = new Agent({
  headersTimeout: ATTEMPT_TIMEOUT_MS,
  bodyTimeout: ATTEMPT_TIMEOUT_MS,
});

type GeminiResponse = {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
    finishReason?: string;
  }>;
  error?: { message?: string };
};

function candidateModels(configured: string): string[] {
  const preferred = configured.trim() || "gemini-3.8-flash";
  return [preferred, ...FALLBACK_MODELS.filter((model) => model !== preferred)];
}

export async function transcribeAudio(input: {
  apiKey: string;
  model: string;
  mimeType: string;
  data: string;
  signal?: AbortSignal;
}): Promise<string> {
  const payload = JSON.stringify({
    systemInstruction: { parts: [{ text: TRANSCRIBE_PROMPT }] },
    contents: [
      {
        role: "user",
        parts: [
          { inlineData: { mimeType: input.mimeType, data: input.data } },
          {
            text: "حوّل هذا التسجيل الصوتي إلى نص عربي مكتوب كما قيل تمامًا، دون إضافة أو شرح.",
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.1,
      maxOutputTokens: 1024,
    },
  });

  const overall = new AbortController();
  const overallTimer = setTimeout(() => overall.abort(), OVERALL_TIMEOUT_MS);
  const onAbort = () => overall.abort();
  input.signal?.addEventListener("abort", onAbort, { once: true });
  let lastError: AppError | null = null;

  try {
    for (const model of candidateModels(input.model)) {
      if (input.signal?.aborted) {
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
            "x-goog-api-key": input.apiKey,
          },
          body: payload,
          signal: attempt.signal,
          // @ts-expect-error Node/undici dispatcher is not in DOM fetch types.
          dispatcher,
        });

        const raw = (await response.json().catch(() => null)) as GeminiResponse | null;
        if (!response.ok || !raw) {
          const message = raw?.error?.message ?? `Gemini request failed (${response.status}).`;
          console.error("[forma] transcription error", { model, status: response.status, message });
          if (response.status === 429 || response.status === 503) {
            lastError = new AppError(
              "RATE_LIMITED",
              "The transcription service is busy right now. Wait a moment and try again.",
              429,
            );
          } else if (response.status === 401 || response.status === 403) {
            throw new AppError(
              "NOT_CONFIGURED",
              "Voice transcription is not configured correctly.",
              503,
            );
          } else {
            lastError = new AppError(
              "AI_FAILED",
              "The voice note could not be transcribed. Please try again.",
              502,
            );
          }
          continue;
        }

        const candidate = raw.candidates?.[0];
        if (candidate?.finishReason === "SAFETY" || candidate?.finishReason === "RECITATION") {
          lastError = new AppError(
            "AI_FAILED",
            "The voice note could not be transcribed. Please try again.",
            502,
          );
          continue;
        }
        return extractTranscriptText(raw);
      } catch (error) {
        if (input.signal?.aborted) {
          throw new AppError("ABORTED", "The request was stopped.", 499);
        }
        if (error instanceof AppError) throw error;
        if (overall.signal.aborted) {
          lastError = new AppError(
            "AI_FAILED",
            "The voice note took too long to transcribe. Please try again.",
            502,
          );
          break;
        }
        console.error("[forma] transcription attempt failed", {
          model,
          error: error instanceof Error ? error.message : String(error),
        });
        lastError = new AppError(
          "AI_FAILED",
          "The voice note could not be transcribed. Please try again.",
          502,
        );
      } finally {
        clearTimeout(attemptTimer);
        overall.signal.removeEventListener("abort", onOverallAbort);
      }
    }

    throw (
      lastError ??
      new AppError("AI_FAILED", "The voice note could not be transcribed. Please try again.", 502)
    );
  } finally {
    clearTimeout(overallTimer);
    input.signal?.removeEventListener("abort", onAbort);
  }
}
