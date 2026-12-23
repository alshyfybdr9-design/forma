"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  AudioLines,
  CheckCircle2,
  Loader2,
  Mic,
  Square,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ClientApiError, parseApiError } from "@/lib/client-api";
import {
  MAX_AUDIO_BYTES,
  MAX_TRANSCRIPT_CHARS,
  normalizeAudioMimeType,
} from "@/lib/voice";

const MAX_SECONDS = 60;
const CLIENT_UPLOAD_LIMIT = 4 * 1024 * 1024;

function formatSeconds(total: number): string {
  const safe = Math.max(0, Math.min(MAX_SECONDS, total));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

function pickRecorderMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  for (const candidate of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(candidate)) return candidate;
    } catch {
      // Ignore unsupported checks and try the next type.
    }
  }
  return "";
}

function mimeFromFileName(name: string): string | null {
  const extension = name.toLowerCase().split(".").pop() ?? "";
  const map: Record<string, string> = {
    mp3: "audio/mpeg",
    m4a: "audio/m4a",
    mp4: "audio/mp4",
    wav: "audio/wav",
    ogg: "audio/ogg",
    oga: "audio/ogg",
    webm: "audio/webm",
    aac: "audio/aac",
  };
  return map[extension] ?? null;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error("Could not read audio."));
    reader.readAsDataURL(blob);
  });
}

function voiceErrorMessage(error: unknown): string {
  if (error instanceof ClientApiError) {
    switch (error.code) {
      case "NOT_CONFIGURED":
        return "التسجيل الصوتي غير جاهز حاليًا. اكتب لنا التفاصيل بالكتابة.";
      case "RATE_LIMITED":
        return "التسجيلات الصوتية كثيرة الآن. انتظر دقيقة وحاول مرة ثانية، أو اكتب التفاصيل.";
      case "AUDIO_TOO_LARGE":
        return "التسجيل كبير شوي. جرّب تسجيلًا أقصر أو ارفع ملفًا أصغر من 4 ميجابايت.";
      case "TRANSCRIPTION_EMPTY":
        return "ما سمعنا كلامًا واضحًا في التسجيل. جرّب مرة ثانية بصوت أوضح، أو اكتب التفاصيل.";
      case "UNSUPPORTED_AUDIO":
        return "صيغة التسجيل غير مدعومة. جرّب MP3 أو M4A أو WAV أو OGG.";
      case "INVALID_AUDIO":
        return "تعذّر قراءة التسجيل. جرّب تسجيلًا جديدًا أو ارفع ملفًا ثانيًا.";
      case "UNAUTHENTICATED":
        return "انتهت جلستك. حدّث الصفحة وسجّل الدخول مرة ثانية.";
      case "INTERNAL_ERROR":
      case "GATEWAY_TIMEOUT":
        return "ما قدرنا نخلّص تفريغ التسجيل بسرعة. جرّب تسجيلًا أقصر أو اكتب التفاصيل بنفسك.";
      default:
        return "تعذّر تفريغ التسجيل. جرّب مرة ثانية أو اكتب التفاصيل بنفسك.";
    }
  }
  if (error instanceof TypeError) {
    return "ما قدرنا نتصل بالخادم. تأكد من اتصالك بالإنترنت وجرّب مرة ثانية.";
  }
  return "تعذّر تفريغ التسجيل. جرّب مرة ثانية أو اكتب التفاصيل بنفسك.";
}

export function VoiceRecorder({
  onTranscript,
  disabled = false,
}: {
  onTranscript: (text: string) => void;
  disabled?: boolean;
}) {
  const [mode, setMode] = useState<
    "idle" | "requesting" | "recording" | "transcribing"
  >("idle");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const mountedRef = useRef(true);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const cancelledRef = useRef(false);
  const timerIdRef = useRef<number | null>(null);
  const autoStopRef = useRef<number | null>(null);
  const onTranscriptRef = useRef(onTranscript);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  const clearTimers = useCallback(() => {
    if (timerIdRef.current !== null) {
      window.clearInterval(timerIdRef.current);
      timerIdRef.current = null;
    }
    if (autoStopRef.current !== null) {
      window.clearTimeout(autoStopRef.current);
      autoStopRef.current = null;
    }
  }, []);

  const stopStream = useCallback(() => {
    const stream = streamRef.current;
    streamRef.current = null;
    if (stream) {
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // Track already ended.
        }
      }
    }
  }, []);

  const transcribeBlob = useCallback(async (blob: Blob, mimeType: string) => {
    if (!mountedRef.current) return;
    setError(null);
    setSuccess(false);
    setMode("transcribing");
    setSeconds(0);
    try {
      if (blob.size > MAX_AUDIO_BYTES) {
        throw new ClientApiError(
          "AUDIO_TOO_LARGE",
          "The voice note is too large.",
          413,
        );
      }
      const data = await blobToBase64(blob);
      const response = await fetch("/api/voice/transcribe", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ audio: { mimeType, data } }),
      });
      if (!response.ok) throw await parseApiError(response);
      const result = (await response.json()) as { text?: unknown };
      const text = typeof result.text === "string" ? result.text.trim() : "";
      if (!text) {
        throw new ClientApiError("TRANSCRIPTION_EMPTY", "No speech detected.", 422);
      }
      if (!mountedRef.current) return;
      onTranscriptRef.current(text.slice(0, MAX_TRANSCRIPT_CHARS));
      setMode("idle");
      setSuccess(true);
    } catch (caught) {
      if (!mountedRef.current) return;
      setMode("idle");
      setError(voiceErrorMessage(caught));
    }
  }, []);

  const stopRecording = useCallback(
    (cancel: boolean) => {
      clearTimers();
      const recorder = recorderRef.current;
      cancelledRef.current = cancel;
      if (cancel) {
        stopStream();
        if (recorder && recorder.state !== "inactive") {
          try {
            recorder.stop();
          } catch {
            // Ignore stop errors after cancellation.
          }
        }
        recorderRef.current = null;
        chunksRef.current = [];
        if (mountedRef.current) {
          setMode("idle");
          setSeconds(0);
        }
        return;
      }
      if (recorder && recorder.state !== "inactive") {
        try {
          recorder.stop();
        } catch {
          stopStream();
          recorderRef.current = null;
          chunksRef.current = [];
          if (mountedRef.current) {
            setMode("idle");
            setSeconds(0);
            setError("تعذّر إكمال التسجيل. جرّب مرة ثانية.");
          }
        }
      } else {
        stopStream();
        recorderRef.current = null;
        chunksRef.current = [];
        if (mountedRef.current) {
          setMode("idle");
          setSeconds(0);
        }
      }
    },
    [clearTimers, stopStream],
  );

  const startRecording = useCallback(async () => {
    if (disabled) return;
    setError(null);
    setSuccess(false);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setError(
        "المتصفح ما يدعم التسجيل الصوتي. تقدر ترفع تسجيلًا صوتيًا أو تكتب التفاصيل.",
      );
      return;
    }

    setMode("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      if (!mountedRef.current) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }
      streamRef.current = stream;

      const selectedMime = pickRecorderMime();
      let recorder: MediaRecorder;
      try {
        recorder = selectedMime
          ? new MediaRecorder(stream, {
              mimeType: selectedMime,
              audioBitsPerSecond: 64_000,
            })
          : new MediaRecorder(stream);
      } catch {
        recorder = new MediaRecorder(stream);
      }

      const baseMime =
        normalizeAudioMimeType(recorder.mimeType) ??
        normalizeAudioMimeType(selectedMime) ??
        "audio/webm";
      recorderRef.current = recorder;
      chunksRef.current = [];
      cancelledRef.current = false;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onerror = () => {
        clearTimers();
        stopStream();
        recorderRef.current = null;
        chunksRef.current = [];
        if (mountedRef.current) {
          setMode("idle");
          setSeconds(0);
          setError("تعذّر إكمال التسجيل. جرّب مرة ثانية أو اكتب التفاصيل.");
        }
      };
      recorder.onstop = () => {
        clearTimers();
        stopStream();
        recorderRef.current = null;
        const chunks = chunksRef.current;
        chunksRef.current = [];
        if (cancelledRef.current) {
          cancelledRef.current = false;
          return;
        }
        const blob = new Blob(chunks, { type: baseMime });
        if (!mountedRef.current) return;
        if (blob.size < 256) {
          setMode("idle");
          setSeconds(0);
          setError("التسجيل قصير جدًا. اضغط سجّل وتكلّم شوي وبعدها أوقف التسجيل.");
          return;
        }
        void transcribeBlob(blob, baseMime);
      };

      recorder.start(500);
      setMode("recording");
      setSeconds(0);

      const startedAt = Date.now();
      timerIdRef.current = window.setInterval(() => {
        if (!mountedRef.current) return;
        setSeconds(Math.min(MAX_SECONDS, Math.floor((Date.now() - startedAt) / 1000)));
      }, 250);
      autoStopRef.current = window.setTimeout(() => {
        stopRecording(false);
      }, MAX_SECONDS * 1000 + 150);
    } catch (caught) {
      stopStream();
      recorderRef.current = null;
      chunksRef.current = [];
      if (!mountedRef.current) return;
      setMode("idle");
      setSeconds(0);
      const name =
        caught && typeof caught === "object" && "name" in caught
          ? String((caught as { name?: unknown }).name)
          : "";
      if (name === "NotAllowedError" || name === "SecurityError") {
        setError(
          "ما قدرنا نوصل للمايك. اسمح للمتصفح باستخدام الميكروفون، أو ارفع تسجيلًا صوتيًا/اكتب التفاصيل.",
        );
      } else if (name === "NotFoundError") {
        setError("ما لقينا ميكروفون متصل. تقدر ترفع تسجيلًا صوتيًا أو تكتب التفاصيل.");
      } else {
        setError("ما قدرنا نبدأ التسجيل. جرّب ترفع تسجيلًا صوتيًا أو تكتب التفاصيل.");
      }
    }
  }, [clearTimers, disabled, stopRecording, stopStream, transcribeBlob]);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || disabled) return;
    setError(null);
    setSuccess(false);

    const mimeType =
      normalizeAudioMimeType(file.type) ?? normalizeAudioMimeType(mimeFromFileName(file.name));
    if (!mimeType) {
      setError("صيغة الملف غير مدعومة. جرّب MP3 أو M4A أو WAV أو OGG.");
      return;
    }
    if (file.size < 256) {
      setError("الملف الصوتي قصير جدًا. جرّب ملفًا ثانيًا.");
      return;
    }
    if (file.size > CLIENT_UPLOAD_LIMIT) {
      setError("حجم التسجيل كبير شوي. جرّب ملفًا أصغر من 4 ميجابايت.");
      return;
    }
    await transcribeBlob(file, mimeType);
  }

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimers();
      const recorder = recorderRef.current;
      if (recorder) {
        recorder.onstop = null;
        recorder.onerror = null;
        try {
          if (recorder.state !== "inactive") recorder.stop();
        } catch {
          // Ignore cleanup errors.
        }
      }
      recorderRef.current = null;
      chunksRef.current = [];
      stopStream();
    };
  }, [clearTimers, stopStream]);

  const busy = mode === "transcribing";

  return (
    <section
      className="rounded-2xl border border-line bg-surface p-4 shadow-[0_10px_30px_-24px_rgba(22,18,63,.35)]"
      aria-label="تسجيل رسالة صوتية"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent">
          <AudioLines className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-semibold text-ink">أو احكِ لنا بصوتك</p>
          <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">
            سجّل رسالة قصيرة بالعربي (حتى دقيقة) ونحوّلها لكلام تقدر تعدّله.
          </p>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-xl border border-danger/20 bg-danger-soft/60 px-3 py-2.5 text-[12px] leading-relaxed text-danger"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>{error}</p>
        </div>
      ) : null}

      {success && mode === "idle" ? (
        <div
          role="status"
          className="mt-3 flex items-start gap-2 rounded-xl border border-success/20 bg-success/10 px-3 py-2.5 text-[12px] leading-relaxed text-success"
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>سمعنا رسالتك وحوّلناها لنص تحت — عدّله براحتك.</p>
        </div>
      ) : null}

      {mode === "recording" ? (
        <div className="mt-4 rounded-2xl border border-danger/20 bg-danger-soft/40 p-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="relative flex size-2.5" aria-hidden="true">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-danger opacity-60" />
                <span className="relative inline-flex size-2.5 rounded-full bg-danger" />
              </span>
              <span className="text-[12.5px] font-medium text-ink">جاري التسجيل…</span>
            </div>
            <span
              dir="ltr"
              className="text-[12px] font-semibold tabular-nums text-muted"
            >
              {formatSeconds(seconds)} / 1:00
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={() => stopRecording(false)}
              className="flex-1"
            >
              <Square className="fill-current" aria-hidden="true" />
              إيقاف التسجيل
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => stopRecording(true)}
            >
              إلغاء
            </Button>
          </div>
        </div>
      ) : mode === "transcribing" ? (
        <div
          role="status"
          aria-live="polite"
          className="mt-4 flex items-center gap-2.5 rounded-2xl border border-line bg-canvas px-3.5 py-3 text-[12.5px] text-muted"
        >
          <Loader2 className="size-4 shrink-0 animate-spin text-accent" aria-hidden="true" />
          نسمع رسالتك ونحوّلها لكلام…
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void startRecording()}
            disabled={disabled || busy || mode === "requesting"}
            className="flex-1"
          >
            {mode === "requesting" ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Mic aria-hidden="true" />
            )}
            {mode === "requesting"
              ? "نطلب إذن الميكروفون…"
              : success
                ? "سجّل مرة ثانية"
                : "سجّل رسالة صوتية"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled || busy || mode === "requesting"}
            className="flex-1"
          >
            <Upload aria-hidden="true" />
            ارفع تسجيلًا
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.m4a,.mp3,.wav,.ogg,.webm,.aac,.mp4"
            className="hidden"
            onChange={(event) => void handleFileChange(event)}
            disabled={disabled}
          />
        </div>
      )}

      <p className="mt-2.5 text-[10.5px] leading-relaxed text-muted/80">
        نستخدم التسجيل فقط لفهم طلبك. الصيغ المدعومة للرفع: MP3، M4A، WAV، OGG.
      </p>
    </section>
  );
}
