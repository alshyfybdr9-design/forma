import { requireApiUser } from "@/lib/supabase/auth";
import { apiError, json, readJsonBody } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { requireGeminiConfig } from "@/lib/env";
import { enforceRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { parseAudioPayload } from "@/lib/voice";
import { transcribeAudio } from "@/lib/ai/transcribe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const { supabase, user } = await requireApiUser();
    await enforceRateLimit(supabase, {
      key: `voice:${user.id}`,
      ...RATE_LIMITS.voice,
    });

    const body = await readJsonBody(request);
    const audio = parseAudioPayload(body.audio);
    const config = requireGeminiConfig();
    const text = await transcribeAudio({
      apiKey: config.apiKey,
      model: config.model,
      mimeType: audio.mimeType,
      data: audio.data,
      signal: request.signal,
    });

    if (!text) {
      throw new AppError(
        "TRANSCRIPTION_EMPTY",
        "We could not hear clear speech in that recording. Try again or type your details instead.",
        422,
      );
    }

    return json({ text });
  } catch (error) {
    return apiError(error);
  }
}
