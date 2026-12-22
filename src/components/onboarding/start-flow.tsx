"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  CalendarCheck,
  Check,
  CheckCircle2,
  Coffee,
  HeartHandshake,
  Loader2,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Phone,
  RotateCcw,
  Scissors,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Stethoscope,
  UtensilsCrossed,
  Wand2,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { VoiceRecorder } from "@/components/onboarding/voice-recorder";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ClientApiError, parseApiError } from "@/lib/client-api";
import {
  BUSINESS_TYPE_OPTIONS,
  GOAL_OPTIONS,
  getBusinessTypeLabel,
  getGoalLabel,
  isOnboardingPhoneValid,
  onboardingSchema,
  type BusinessType,
  type Goal,
} from "@/lib/onboarding";
import { cn } from "@/lib/utils";

type Step = "business" | "goal" | "details" | "review" | "generating";
type GenPhase = "connecting" | "planning" | "writing" | "saving" | "done" | "error";

const STEP_ORDER: Step[] = ["business", "goal", "details", "review"];

const STEP_LABELS: Record<Step, string> = {
  business: "نوع النشاط",
  goal: "هدف الزوار",
  details: "تفاصيل إضافية",
  review: "المراجعة",
  generating: "بناء الموقع",
};

const GEN_STEPS = [
  { key: "connecting", label: "نجهّز مساحة العمل" },
  { key: "planning", label: "نفهم فكرتك ونختار الأسلوب" },
  { key: "writing", label: "نبني الصفحات ونكتب النصوص" },
  { key: "saving", label: "نحفظ الموقع ونجهّز المعاينة" },
] as const;

const MAX_DETAILS = 1200;

function firstName(fullName: string | null | undefined): string {
  return (fullName ?? "").trim().split(/\s+/)[0]?.slice(0, 20) ?? "";
}

function friendlyBuildError(error: unknown): string {
  if (error instanceof ClientApiError) {
    switch (error.code) {
      case "INVALID_INPUT":
        return "في معلومة ناقصة أو غير صحيحة. ارجع للإجابات وتأكد منها.";
      case "RATE_LIMITED":
        return "الطلبات كثيرة شوي الآن. انتظر دقيقة وحاول مرة ثانية.";
      case "NOT_CONFIGURED":
        return "خدمة بناء المواقع غير جاهزة حاليًا. حاول بعد قليل.";
      case "PROJECT_BUSY":
      case "ALREADY_RUNNING":
        return "موقعك قيد التجهيز الآن. انتظر لحظة وحاول مرة ثانية.";
      case "UNAUTHENTICATED":
        return "انتهت جلستك. سجّل الدخول مرة ثانية وكمّل من حيث وقفت.";
      case "PROJECT_LIMIT_REACHED":
        return "وصلت للحد الأقصى للمشاريع في خطتك الحالية.";
      case "INSUFFICIENT_CREDITS":
        return "ما عندك رصيد كافٍ لبناء الموقع حاليًا.";
      case "FILE_VALIDATION_FAILED":
        return "الموقع طلع أكبر من اللازم. حاول مرة ثانية.";
      case "AI_FAILED":
      case "AI_INVALID_OUTPUT":
      case "AI_INCOMPLETE":
        return "تعثّر تجهيز الموقع. جرّب مرة ثانية.";
      default:
        return "صار خطأ غير متوقع أثناء تجهيز موقعك. جرّب مرة ثانية.";
    }
  }
  if (error instanceof TypeError) {
    return "ما قدرنا نتصل بالخادم. تأكد من اتصالك بالإنترنت وجرّب مرة ثانية.";
  }
  return "صار خطأ غير متوقع أثناء تجهيز موقعك. جرّب مرة ثانية.";
}

function validationErrorMessage(issue: { path: readonly PropertyKey[] }): string {
  const field = String(issue.path[0] ?? "");
  switch (field) {
    case "businessType":
    case "businessTypeOther":
      return "راجع نوع النشاط — اختر نوعًا أو اكتب وصفًا قصيرًا.";
    case "goal":
    case "goalOther":
      return "راجع هدف الزوار — اختر هدفًا أو اكتب وصفًا قصيرًا.";
    case "phone":
      return "رقم الجوال شكله غير صحيح. اكتبه مثل 9665xxxxxxxx أو اتركه فاضي.";
    case "businessName":
      return "اسم النشاط طويل شوي — قصّره شوي.";
    case "details":
      return "التفاصيل طويلة شوي — قصّرها شوي.";
    default:
      return "راجع الإجابات وحاول مرة ثانية.";
  }
}

type ChatEvent =
  | { type: "status"; status: string }
  | { type: "done" };

function parseSseBlock(block: string): Record<string, unknown> | null {
  let eventName = "";
  const dataLines: string[] = [];
  for (const line of block.split("\n")) {
    if (!line || line.startsWith(":")) continue;
    if (line.startsWith("event:")) eventName = line.slice(6).trim();
    else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
  }
  if (dataLines.length === 0) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(dataLines.join("\n"));
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const record = parsed as Record<string, unknown>;
  if (!record.type && eventName) record.type = eventName;
  return record;
}

async function consumeProjectChat(
  projectId: string,
  onEvent: (event: ChatEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const response = await fetch(
    `/api/projects/${encodeURIComponent(projectId)}/chat`,
    {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: "{}",
      signal,
    },
  );
  if (!response.ok) throw await parseApiError(response);
  if (!response.body) {
    throw new ClientApiError(
      "STREAM_UNAVAILABLE",
      "Streaming is unavailable in this browser.",
      500,
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
      let boundary = buffer.indexOf("\n\n");
      while (boundary >= 0) {
        const block = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        const event = parseSseBlock(block);
        if (event) {
          const type = String(event.type ?? "");
          if (type === "error") {
            throw new ClientApiError(
              String(event.code ?? "AI_FAILED"),
              String(event.message ?? "AI request failed."),
              502,
              event.details,
            );
          }
          if (type === "status") {
            onEvent({ type: "status", status: String(event.status ?? "") });
          } else if (type === "done") {
            onEvent({ type: "done" });
            try {
              await reader.cancel();
            } catch {
              // Stream already closed.
            }
            return;
          }
        }
        boundary = buffer.indexOf("\n\n");
      }
    }
  } catch (error) {
    try {
      await reader.cancel();
    } catch {
      // Stream already closed.
    }
    throw error;
  }

  throw new ClientApiError(
    "AI_INCOMPLETE",
    "The website build stopped before finishing.",
    502,
  );
}

function BusinessIcon({ id, className }: { id: BusinessType; className?: string }) {
  switch (id) {
    case "cafe":
      return <Coffee className={className} aria-hidden="true" />;
    case "restaurant":
      return <UtensilsCrossed className={className} aria-hidden="true" />;
    case "store":
      return <ShoppingBag className={className} aria-hidden="true" />;
    case "clinic":
      return <Stethoscope className={className} aria-hidden="true" />;
    case "salon":
      return <Scissors className={className} aria-hidden="true" />;
    case "realestate":
      return <Building2 className={className} aria-hidden="true" />;
    case "services":
      return <Briefcase className={className} aria-hidden="true" />;
    case "other":
      return <Sparkles className={className} aria-hidden="true" />;
  }
}

function GoalIcon({ id, className }: { id: Goal; className?: string }) {
  switch (id) {
    case "call":
      return <Phone className={className} aria-hidden="true" />;
    case "whatsapp":
      return <MessageCircle className={className} aria-hidden="true" />;
    case "book":
      return <CalendarCheck className={className} aria-hidden="true" />;
    case "order":
      return <ShoppingCart className={className} aria-hidden="true" />;
    case "visit":
      return <MapPin className={className} aria-hidden="true" />;
    case "learn":
      return <HeartHandshake className={className} aria-hidden="true" />;
    case "other":
      return <MoreHorizontal className={className} aria-hidden="true" />;
  }
}

function OptionCard({
  selected,
  onClick,
  icon,
  label,
  hint,
}: {
  selected: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  hint: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "group relative flex min-h-[6.6rem] w-full flex-col items-start gap-2 rounded-2xl border p-3.5 text-start transition-all duration-200",
        selected
          ? "border-accent bg-accent-soft/70 shadow-[0_12px_28px_-18px_rgba(91,75,255,.55)]"
          : "border-line bg-surface hover:border-accent/35 hover:bg-accent-soft/25",
      )}
    >
      <span
        className={cn(
          "grid size-9 place-items-center rounded-xl transition-colors [&_svg]:size-[18px]",
          selected
            ? "bg-accent text-white"
            : "bg-canvas text-ink/65 group-hover:bg-accent-soft group-hover:text-accent",
        )}
      >
        {icon}
      </span>
      <span className="block text-[12.5px] font-semibold leading-snug text-ink">
        {label}
      </span>
      <span className="block text-[10.5px] leading-relaxed text-muted">{hint}</span>
      {selected ? (
        <span className="absolute end-2.5 top-2.5 grid size-5 place-items-center rounded-full bg-accent text-white">
          <Check className="size-3" aria-hidden="true" />
        </span>
      ) : null}
    </button>
  );
}

function StepHeading({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="mt-7">
      <span className="eyebrow">{eyebrow}</span>
      <h1 className="mt-3 font-[family-name:var(--font-alexandria)] text-[clamp(1.55rem,6vw,2.05rem)] font-extrabold leading-[1.28] tracking-[-0.025em] text-ink">
        {title}
      </h1>
      <p className="mt-2 text-[13px] leading-relaxed text-muted sm:text-[13.5px]">
        {subtitle}
      </p>
    </div>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="mt-4 flex items-start gap-2 rounded-2xl border border-danger/20 bg-danger-soft/60 px-4 py-3 text-[12.5px] leading-relaxed text-danger"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
}

function SummaryRow({
  label,
  value,
  icon,
  onEdit,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  onEdit: () => void;
}) {
  return (
    <div className="flex items-center gap-3 p-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent [&_svg]:size-[18px]">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[10.5px] font-medium text-muted">{label}</p>
        <p className="mt-0.5 text-[13px] font-semibold leading-snug text-ink">
          {value}
        </p>
      </div>
      <button
        type="button"
        onClick={onEdit}
        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-canvas px-3 py-1.5 text-[11px] font-medium text-ink transition-colors hover:border-accent/40 hover:text-accent"
      >
        <Pencil className="size-3" aria-hidden="true" />
        تعديل
      </button>
    </div>
  );
}

export function StartFlow({ userName }: { userName?: string | null }) {
  const [step, setStep] = useState<Step>("business");
  const [businessType, setBusinessType] = useState<BusinessType | null>(null);
  const [businessTypeOther, setBusinessTypeOther] = useState("");
  const [goal, setGoal] = useState<Goal | null>(null);
  const [goalOther, setGoalOther] = useState("");
  const [phone, setPhone] = useState("");
  const [details, setDetails] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [returnToReview, setReturnToReview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [genPhase, setGenPhase] = useState<GenPhase>("connecting");
  const [genError, setGenError] = useState<string | null>(null);
  const [genNeedsLogin, setGenNeedsLogin] = useState(false);

  const redirectTimerRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const handleTranscript = useCallback((text: string) => {
    setDetails((previous) => {
      const clean = previous.trim();
      const combined = clean ? `${clean}\n${text}` : text;
      return combined.slice(0, MAX_DETAILS);
    });
  }, []);

  const runGeneration = useCallback(async (id: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setGenError(null);
    setGenNeedsLogin(false);
    setGenPhase("connecting");

    try {
      await consumeProjectChat(
        id,
        (event) => {
          if (event.type === "status") {
            if (
              event.status === "planning" ||
              event.status === "writing" ||
              event.status === "saving"
            ) {
              setGenPhase(event.status);
            }
          } else if (event.type === "done") {
            setGenPhase("done");
          }
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setGenPhase("done");
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
      redirectTimerRef.current = window.setTimeout(() => {
        window.location.assign(`/studio?project=${encodeURIComponent(id)}`);
      }, 750);
    } catch (caught) {
      if (controller.signal.aborted) return;
      setGenNeedsLogin(caught instanceof ClientApiError && caught.code === "UNAUTHENTICATED");
      setGenError(friendlyBuildError(caught));
      setGenPhase("error");
    }
  }, []);

  function handleNextBusiness() {
    if (!businessType) return;
    if (businessType === "other" && businessTypeOther.trim().length < 2) return;
    setError(null);
    if (returnToReview) {
      setReturnToReview(false);
      setStep("review");
      return;
    }
    setStep("goal");
  }

  function handleBackGoal() {
    setError(null);
    if (returnToReview) {
      setReturnToReview(false);
      setStep("review");
      return;
    }
    setStep("business");
  }

  function handleNextGoal() {
    if (!goal) return;
    if (goal === "other" && goalOther.trim().length < 2) return;
    if (!isOnboardingPhoneValid(phone)) return;
    setError(null);
    if (returnToReview) {
      setReturnToReview(false);
      setStep("review");
      return;
    }
    setStep("details");
  }

  function handleBackDetails() {
    setError(null);
    setReturnToReview(false);
    setStep("goal");
  }

  function openFromSummary(target: "business" | "goal") {
    setError(null);
    setReturnToReview(true);
    setStep(target);
  }

  async function handleSubmitReview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    if (!businessType || !goal) {
      setError("اختر نوع النشاط وهدف الزوار أولًا.");
      setStep(!businessType ? "business" : "goal");
      return;
    }

    const parsed = onboardingSchema.safeParse({
      businessType,
      businessTypeOther: businessType === "other" ? businessTypeOther.trim() : "",
      goal,
      goalOther: goal === "other" ? goalOther.trim() : "",
      businessName: businessName.trim(),
      phone: phone.trim(),
      details: details.trim(),
    });
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      setError(first ? validationErrorMessage(first) : "راجع الإجابات وحاول مرة ثانية.");
      return;
    }

    setError(null);
    setSubmitting(true);
    setProjectId(null);
    setGenError(null);
    setGenNeedsLogin(false);
    setGenPhase("connecting");
    setStep("generating");

    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ onboarding: parsed.data, useBrand: true }),
      });
      if (!response.ok) throw await parseApiError(response);
      const data = (await response.json()) as { project?: { id?: unknown } };
      const id = typeof data.project?.id === "string" ? data.project.id : "";
      if (!id) {
        throw new ClientApiError(
          "INVALID_RESPONSE",
          "The server did not return a project.",
          500,
        );
      }
      setProjectId(id);
      setSubmitting(false);
      void runGeneration(id);
    } catch (caught) {
      setSubmitting(false);
      setGenNeedsLogin(caught instanceof ClientApiError && caught.code === "UNAUTHENTICATED");
      setGenError(friendlyBuildError(caught));
      setGenPhase("error");
    }
  }

  function handleRetry() {
    if (!projectId) {
      setStep("review");
      setGenError(null);
      setGenNeedsLogin(false);
      setGenPhase("connecting");
      return;
    }
    void runGeneration(projectId);
  }

  const businessValid =
    businessType !== null &&
    (businessType !== "other" || businessTypeOther.trim().length >= 2);
  const phoneInvalid = phone.trim().length > 0 && !isOnboardingPhoneValid(phone);
  const goalValid =
    goal !== null &&
    (goal !== "other" || goalOther.trim().length >= 2) &&
    !phoneInvalid;

  const stepIndex = STEP_ORDER.indexOf(step);
  const progress = step === "generating" ? 100 : ((stepIndex + 1) / STEP_ORDER.length) * 100;
  const greeting = firstName(userName);

  return (
    <div
      dir="rtl"
      lang="ar"
      className="relative min-h-dvh overflow-x-hidden bg-canvas text-ink"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -top-24 right-[-6rem] size-72 rounded-full bg-accent/10 blur-3xl" />
        <div className="absolute left-[-7rem] top-1/3 size-72 rounded-full bg-gold/20 blur-3xl" />
      </div>

      <div className="relative mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-5 pb-10 pt-5 sm:px-7">
        <header className="flex items-center justify-between gap-3">
          <Link href="/" aria-label="فورما — الصفحة الرئيسية" className="shrink-0">
            <Logo />
          </Link>
          <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-line bg-white/75 px-3 py-1.5 text-[11px] font-medium text-muted backdrop-blur">
            <Sparkles className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
            <span className="truncate">
              {greeting ? `يا هلا ${greeting}` : "أهلًا بك في فورما"}
            </span>
          </span>
        </header>

        <div className="mt-7">
          <div className="flex items-center justify-between gap-3 text-[11px] font-medium text-muted">
            <span>
              {step === "generating"
                ? "نبني موقعك"
                : `الخطوة ${stepIndex + 1} من ${STEP_ORDER.length}`}
            </span>
            <span>{STEP_LABELS[step]}</span>
          </div>
          <div
            role="progressbar"
            aria-label="تقدّم إعداد الموقع"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress)}
            className="mt-2 h-2 overflow-hidden rounded-full bg-accent-soft"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-500 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <main className="flex flex-1 flex-col">
          {step === "business" ? (
            <section aria-labelledby="start-step-title">
              <StepHeading
                eyebrow="نبدأ بخطوة بسيطة"
                title="وش نوع نشاطك؟"
                subtitle="اختر الأقرب لك — نقدر نعدّله في أي وقت. ما تحتاج تعرف شي عن التصميم أو البرمجة."
              />
              <h2 id="start-step-title" className="sr-only">
                اختر نوع النشاط
              </h2>
              <div className="mt-5 grid grid-cols-2 gap-2.5">
                {BUSINESS_TYPE_OPTIONS.map((option) => (
                  <OptionCard
                    key={option.id}
                    selected={businessType === option.id}
                    onClick={() => {
                      setBusinessType(option.id);
                      setError(null);
                    }}
                    icon={<BusinessIcon id={option.id} />}
                    label={option.label}
                    hint={option.hint}
                  />
                ))}
              </div>

              {businessType === "other" ? (
                <div className="mt-4 space-y-1.5 rounded-2xl border border-line bg-surface p-4">
                  <Label htmlFor="business-other">اكتب نوع نشاطك</Label>
                  <Input
                    id="business-other"
                    value={businessTypeOther}
                    onChange={(event) => setBusinessTypeOther(event.target.value)}
                    maxLength={80}
                    placeholder="مثال: مكتب محاسبة، قاعة أفراح، مدرسة…"
                    autoComplete="off"
                  />
                  {businessTypeOther.trim().length === 1 ? (
                    <p className="text-[11px] text-danger">اكتب حرفين على الأقل.</p>
                  ) : null}
                </div>
              ) : null}

              <div className="mt-6">
                <Button
                  type="button"
                  size="lg"
                  onClick={handleNextBusiness}
                  disabled={!businessValid}
                  className="w-full"
                >
                  {returnToReview ? "حفظ والرجوع للمراجعة" : "التالي"}
                  <ArrowLeft aria-hidden="true" />
                </Button>
              </div>
            </section>
          ) : null}

          {step === "goal" ? (
            <section>
              <StepHeading
                eyebrow="الخطوة الثانية"
                title="وش تبيهم يسوون زوار موقعك؟"
                subtitle="اختر الهدف الأهم — نبرزه في أول الصفحة وفي كل الأزرار."
              />
              <div className="mt-5 grid grid-cols-2 gap-2.5">
                {GOAL_OPTIONS.map((option) => (
                  <OptionCard
                    key={option.id}
                    selected={goal === option.id}
                    onClick={() => {
                      setGoal(option.id);
                      setError(null);
                    }}
                    icon={<GoalIcon id={option.id} />}
                    label={option.label}
                    hint={option.hint}
                  />
                ))}
              </div>

              {goal === "other" ? (
                <div className="mt-4 space-y-1.5 rounded-2xl border border-line bg-surface p-4">
                  <Label htmlFor="goal-other">اكتب هدف موقعك</Label>
                  <Input
                    id="goal-other"
                    value={goalOther}
                    onChange={(event) => setGoalOther(event.target.value)}
                    maxLength={80}
                    placeholder="مثال: تسجيل الزوار في ورشة، عرض قائمة الأسعار…"
                    autoComplete="off"
                  />
                  {goalOther.trim().length === 1 ? (
                    <p className="text-[11px] text-danger">اكتب حرفين على الأقل.</p>
                  ) : null}
                </div>
              ) : null}

              {goal === "call" || goal === "whatsapp" ? (
                <div className="mt-4 space-y-1.5 rounded-2xl border border-line bg-surface p-4">
                  <Label htmlFor="goal-phone">
                    {goal === "call"
                      ? "رقم الجوال للاتصال (اختياري)"
                      : "رقم الواتساب (اختياري)"}
                  </Label>
                  <Input
                    id="goal-phone"
                    type="tel"
                    inputMode="tel"
                    dir="ltr"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    maxLength={24}
                    placeholder="9665xxxxxxxx"
                    autoComplete="tel"
                    aria-invalid={phoneInvalid || undefined}
                    className="text-start"
                  />
                  <p
                    className={cn(
                      "text-[10.5px] leading-relaxed",
                      phoneInvalid ? "text-danger" : "text-muted",
                    )}
                  >
                    {phoneInvalid
                      ? "شكله غير صحيح — اكتبه مثل 9665xxxxxxxx أو اتركه فاضي."
                      : "اكتبه مع رمز الدولة عشان الزر يشتغل مباشرة. تقدر تضيفه أو تعدّله لاحقًا."}
                  </p>
                </div>
              ) : null}

              <div className="mt-6 flex items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={handleBackGoal}
                  className="shrink-0"
                >
                  <ArrowRight aria-hidden="true" />
                  رجوع
                </Button>
                <Button
                  type="button"
                  size="lg"
                  onClick={handleNextGoal}
                  disabled={!goalValid}
                  className="flex-1"
                >
                  {returnToReview ? "حفظ والرجوع للمراجعة" : "التالي"}
                  <ArrowLeft aria-hidden="true" />
                </Button>
              </div>
            </section>
          ) : null}

          {step === "details" ? (
            <section>
              <StepHeading
                eyebrow="الخطوة الثالثة"
                title="تبغى تضيف شي؟"
                subtitle="اختياري تمامًا — أي تفاصيل عن خدماتك أو أسعارك أو أسلوبك. اكتبها أو سجّلها بصوتك."
              />
              <div className="mt-5 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="details">تفاصيل إضافية (اختياري)</Label>
                  <span className="text-[10.5px] tabular-nums text-muted">
                    {details.length} / {MAX_DETAILS}
                  </span>
                </div>
                <Textarea
                  id="details"
                  rows={5}
                  maxLength={MAX_DETAILS}
                  value={details}
                  onChange={(event) => setDetails(event.target.value)}
                  placeholder="مثال: عندنا جلسات خارجية، نفتح من ٣ العصر إلى ١٢ الليل، والقهوة المختصة هي الأكثر طلبًا…"
                  className="rounded-2xl p-4 text-[13px] leading-relaxed"
                />
              </div>

              <div className="mt-3">
                <VoiceRecorder onTranscript={handleTranscript} />
              </div>

              <div className="mt-6 flex items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={handleBackDetails}
                  className="shrink-0"
                >
                  <ArrowRight aria-hidden="true" />
                  رجوع
                </Button>
                <Button
                  type="button"
                  size="lg"
                  onClick={() => {
                    setError(null);
                    setStep("review");
                  }}
                  className="flex-1"
                >
                  {details.trim() ? "التالي" : "تخطّي"}
                  <ArrowLeft aria-hidden="true" />
                </Button>
              </div>
            </section>
          ) : null}

          {step === "review" ? (
            <section>
              <StepHeading
                eyebrow="الخطوة الأخيرة"
                title="هذي خلاصة موقعك"
                subtitle="تأكد من المعلومات، وعدّل اللي تبغى قبل ما نبدأ البناء."
              />
              <form onSubmit={handleSubmitReview} className="mt-5 space-y-3">
                {businessType && goal ? (
                  <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_12px_34px_-28px_rgba(22,18,63,.45)]">
                    <SummaryRow
                      label="نوع النشاط"
                      value={getBusinessTypeLabel({ businessType, businessTypeOther })}
                      icon={<BusinessIcon id={businessType} />}
                      onEdit={() => openFromSummary("business")}
                    />
                    <div className="h-px bg-line" />
                    <SummaryRow
                      label="هدف الزوار"
                      value={getGoalLabel({ goal, goalOther })}
                      icon={<GoalIcon id={goal} />}
                      onEdit={() => openFromSummary("goal")}
                    />
                  </div>
                ) : null}

                <div className="space-y-4 rounded-2xl border border-line bg-surface p-4 shadow-[0_12px_34px_-28px_rgba(22,18,63,.45)]">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="summary-name">اسم النشاط (اختياري)</Label>
                      <span className="text-[10.5px] text-muted">يظهر في عنوان الموقع</span>
                    </div>
                    <Input
                      id="summary-name"
                      value={businessName}
                      onChange={(event) => setBusinessName(event.target.value)}
                      maxLength={80}
                      placeholder="مثال: مقهى رشفة"
                      autoComplete="organization"
                    />
                    {!businessName.trim() ? (
                      <p className="text-[10.5px] leading-relaxed text-muted">
                        اتركه فاضي وإحنا نقترح اسمًا مناسبًا لنشاطك.
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="summary-phone">رقم الجوال (اختياري)</Label>
                    <Input
                      id="summary-phone"
                      type="tel"
                      inputMode="tel"
                      dir="ltr"
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      maxLength={24}
                      placeholder="9665xxxxxxxx"
                      autoComplete="tel"
                      aria-invalid={phoneInvalid || undefined}
                      className="text-start"
                    />
                    <p
                      className={cn(
                        "text-[10.5px] leading-relaxed",
                        phoneInvalid ? "text-danger" : "text-muted",
                      )}
                    >
                      {phoneInvalid
                        ? "شكله غير صحيح — اكتبه مثل 9665xxxxxxxx أو اتركه فاضي."
                        : "يوضع في أزرار الاتصال أو الواتساب إذا كان مناسبًا لهدفك."}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="summary-details">تفاصيل إضافية (اختياري)</Label>
                      <span className="text-[10.5px] tabular-nums text-muted">
                        {details.length} / {MAX_DETAILS}
                      </span>
                    </div>
                    <Textarea
                      id="summary-details"
                      rows={4}
                      maxLength={MAX_DETAILS}
                      value={details}
                      onChange={(event) => setDetails(event.target.value)}
                      placeholder="أي شي تحب يظهر في الموقع: خدمات، أسعار، أوقات عمل…"
                      className="rounded-2xl p-4 text-[13px] leading-relaxed"
                    />
                  </div>
                </div>

                {error ? <ErrorBanner message={error} /> : null}

                <div className="flex items-center gap-3 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={() => {
                      setError(null);
                      setReturnToReview(false);
                      setStep("details");
                    }}
                    className="shrink-0"
                  >
                    <ArrowRight aria-hidden="true" />
                    رجوع
                  </Button>
                  <Button
                    type="submit"
                    size="lg"
                    disabled={submitting || phoneInvalid}
                    className="flex-1"
                  >
                    {submitting ? (
                      <Loader2 className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Sparkles aria-hidden="true" />
                    )}
                    {submitting ? "نجهّز موقعك…" : "ابنِ موقعي الآن"}
                  </Button>
                </div>
                <p className="text-center text-[11px] leading-relaxed text-muted">
                  مجاني وبدون بطاقة ائتمان — وتقدر تعدّل موقعك بعدين بالمحادثة.
                </p>
              </form>
            </section>
          ) : null}

          {step === "generating" ? (
            <section className="flex flex-1 flex-col justify-center py-8" aria-live="polite">
              {genPhase === "error" ? (
                <div className="rounded-3xl border border-line bg-surface p-6 text-center shadow-[0_24px_60px_-40px_rgba(22,18,63,.5)] sm:p-8">
                  <span className="mx-auto grid size-16 place-items-center rounded-3xl bg-danger-soft text-danger">
                    <AlertCircle className="size-8" aria-hidden="true" />
                  </span>
                  <h1 className="mt-5 font-[family-name:var(--font-alexandria)] text-[1.45rem] font-extrabold leading-snug tracking-[-0.02em] text-ink">
                    تعثّرنا شوي
                  </h1>
                  <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-muted">
                    {genError}
                  </p>
                  <div className="mt-6">
                    {genNeedsLogin ? (
                      <Button asChild size="lg" className="w-full sm:w-auto">
                        <Link href="/login?next=%2Fstart">تسجيل الدخول</Link>
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="lg"
                        onClick={handleRetry}
                        className="w-full sm:w-auto"
                      >
                        <RotateCcw aria-hidden="true" />
                        {projectId ? "حاول مرة ثانية" : "الرجوع للمراجعة"}
                      </Button>
                    )}
                  </div>
                  <p className="mt-4 text-[11px] leading-relaxed text-muted">
                    إجاباتك محفوظة في هذه الصفحة — ما تحتاج تعيدها من البداية.
                  </p>
                </div>
              ) : genPhase === "done" ? (
                <div className="rounded-3xl border border-line bg-surface p-6 text-center shadow-[0_24px_60px_-40px_rgba(22,18,63,.5)] sm:p-8">
                  <span className="mx-auto grid size-20 place-items-center rounded-[1.7rem] bg-success/10 text-success">
                    <CheckCircle2 className="size-10" aria-hidden="true" />
                  </span>
                  <h1 className="mt-5 font-[family-name:var(--font-alexandria)] text-[1.6rem] font-extrabold leading-snug tracking-[-0.02em] text-ink">
                    موقعك جاهز! 🎉
                  </h1>
                  <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-muted">
                    نفتح لك الاستوديو الحين عشان تشوف موقعك وتنشره بضغطة.
                  </p>
                  <div className="mt-5 flex items-center justify-center gap-2 text-[12px] font-medium text-accent">
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    نفتح الاستوديو…
                  </div>
                </div>
              ) : (
                <div className="mx-auto w-full max-w-lg text-center">
                  <div
                    className="relative mx-auto grid size-20 place-items-center rounded-[1.8rem] bg-accent text-white shadow-[0_24px_50px_-24px_rgba(91,75,255,.85)]"
                    aria-hidden="true"
                  >
                    <Wand2 className="size-9" />
                    <span className="absolute -end-2 -top-2 grid size-8 place-items-center rounded-full bg-gold text-ink shadow-soft">
                      <Sparkles className="size-4" />
                    </span>
                  </div>
                  <h1 className="mt-6 font-[family-name:var(--font-alexandria)] text-[clamp(1.5rem,5.5vw,1.9rem)] font-extrabold leading-snug tracking-[-0.025em] text-ink">
                    نبني موقعك الحين…
                  </h1>
                  <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-muted">
                    نجهّز التصميم والنصوص على مزاج نشاطك. غالبًا ياخذ من دقيقة إلى ٣ دقائق — لا تسكّر الصفحة.
                  </p>

                  <div className="mt-6 space-y-1 rounded-3xl border border-line bg-surface p-3 text-start shadow-[0_18px_46px_-32px_rgba(22,18,63,.45)] sm:p-4">
                    {GEN_STEPS.map((item, index) => {
                      const activeIndex = GEN_STEPS.findIndex(
                        (entry) => entry.key === genPhase,
                      );
                      const isDone = index < activeIndex;
                      const isActive = index === activeIndex;
                      return (
                        <div
                          key={item.key}
                          className={cn(
                            "flex items-center gap-3 rounded-2xl px-2.5 py-3 transition-colors",
                            isActive ? "bg-accent-soft/60" : "",
                          )}
                        >
                          <span
                            className={cn(
                              "grid size-7 shrink-0 place-items-center rounded-full border text-[11px]",
                              isDone
                                ? "border-success/20 bg-success/10 text-success"
                                : isActive
                                  ? "border-accent/30 bg-white text-accent"
                                  : "border-line bg-canvas text-muted/60",
                            )}
                          >
                            {isDone ? (
                              <Check className="size-3.5" aria-hidden="true" />
                            ) : isActive ? (
                              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <span aria-hidden="true">{index + 1}</span>
                            )}
                          </span>
                          <span
                            className={cn(
                              "text-[12.5px] leading-relaxed",
                              isDone
                                ? "text-muted"
                                : isActive
                                  ? "font-semibold text-ink"
                                  : "text-muted/70",
                            )}
                          >
                            {item.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <p className="mt-4 flex items-center justify-center gap-2 text-[11.5px] text-muted">
                    <Loader2 className="size-3.5 animate-spin text-accent" aria-hidden="true" />
                    نشتغل على موقعك الآن — خلك قريب.
                  </p>
                </div>
              )}
            </section>
          ) : null}
        </main>
      </div>
    </div>
  );
}
