"use client";

import Link from "next/link";
import { useActionState } from "react";
import { AlertCircle, ArrowUpRight, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  signInAction,
  signUpAction,
  requestPasswordResetAction,
  updatePasswordAction,
} from "@/lib/auth/actions";
import { initialAuthState } from "@/lib/auth/state";
import type { Dictionary } from "@/lib/i18n/dictionaries/ar";

function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-xl border border-danger/15 bg-danger-soft px-3.5 py-3 text-[12.5px] text-danger"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

function Field({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

export function LoginForm({
  dict,
  next,
  notice,
}: {
  dict: Dictionary;
  next: string;
  notice?: "callback" | "reset";
}) {
  const [state, formAction, pending] = useActionState(signInAction, initialAuthState);

  return (
    <div>
      <h1 className="text-[clamp(2rem,4vw,2.8rem)] font-[family-name:var(--font-alexandria)] font-extrabold leading-[1.18] tracking-[-0.03em] text-ink">
        {dict.auth.loginTitle}
      </h1>
      <p className="mt-3 text-[13.5px] leading-relaxed text-muted">
        {dict.auth.loginSubtitle}
      </p>

      {notice === "reset" ? (
        <div className="mt-6 rounded-xl border border-success/15 bg-success/10 px-3.5 py-3 text-[12.5px] text-success">
          {dict.auth.resetSuccess}
        </div>
      ) : null}
      {notice === "callback" ? (
        <div className="mt-6 rounded-xl border border-danger/15 bg-danger-soft px-3.5 py-3 text-[12.5px] text-danger">
          {dict.auth.callbackError}
        </div>
      ) : null}

      <form action={formAction} className="mt-7 space-y-5">
        <input type="hidden" name="next" value={next} />
        <Field id="login-email" label={dict.common.email}>
          <Input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder={dict.auth.emailPlaceholder}
            aria-invalid={state.status === "error" ? undefined : undefined}
          />
        </Field>
        <Field id="login-password" label={dict.common.password}>
          <Input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            placeholder={dict.auth.passwordPlaceholder}
          />
        </Field>
        <div className="flex justify-end">
          <Link
            href="/forgot-password"
            className="text-[12px] text-muted underline-offset-4 hover:text-ink hover:underline"
          >
            {dict.auth.forgotLink}
          </Link>
        </div>
        <FormError message={state.status === "error" ? state.message : undefined} />
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? dict.common.loading : dict.auth.loginCta}
          {!pending ? <ArrowUpRight className="flip-x" aria-hidden="true" /> : null}
        </Button>
      </form>

      <p className="mt-6 text-center text-[12.5px] text-muted">
        {dict.auth.noAccount}{" "}
        <Link
          href={`/signup${next !== "/dashboard" ? `?next=${encodeURIComponent(next)}` : ""}`}
          className="font-medium text-ink underline-offset-4 hover:underline"
        >
          {dict.auth.createLink}
        </Link>
      </p>
    </div>
  );
}

export function SignupForm({ dict, next }: { dict: Dictionary; next: string }) {
  const [state, formAction, pending] = useActionState(signUpAction, initialAuthState);

  if (state.status === "success") {
    return (
      <div className="text-center sm:text-start">
        <span className="grid size-12 place-items-center rounded-full bg-accent-soft text-[#4332e0]">
          <Mail className="size-5" aria-hidden="true" />
        </span>
        <h1 className="mt-6 text-[clamp(1.8rem,4vw,2.5rem)] font-[family-name:var(--font-alexandria)] font-extrabold leading-[1.18] tracking-[-0.03em] text-ink">
          {dict.auth.checkEmailTitle}
        </h1>
        <p className="mt-3 text-[13.5px] leading-relaxed text-muted">
          {dict.auth.checkEmailBody}
        </p>
        {state.email ? (
          <p className="mt-4 rounded-xl border border-line bg-surface px-4 py-3 text-[13px] font-medium">
            {state.email}
          </p>
        ) : null}
        <Button asChild variant="outline" className="mt-7 w-full">
          <Link href="/login">{dict.auth.backToLogin}</Link>
        </Button>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-[clamp(2rem,4vw,2.8rem)] font-[family-name:var(--font-alexandria)] font-extrabold leading-[1.18] tracking-[-0.03em] text-ink">
        {dict.auth.signupTitle}
      </h1>
      <p className="mt-3 text-[13.5px] leading-relaxed text-muted">
        {dict.auth.signupSubtitle}
      </p>

      <form action={formAction} className="mt-7 space-y-5">
        <input type="hidden" name="next" value={next} />
        <Field id="signup-name" label={dict.auth.name}>
          <Input
            id="signup-name"
            name="full_name"
            autoComplete="name"
            required
            maxLength={120}
            placeholder={dict.auth.namePlaceholder}
          />
        </Field>
        <Field id="signup-email" label={dict.common.email}>
          <Input
            id="signup-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder={dict.auth.emailPlaceholder}
          />
        </Field>
        <Field id="signup-password" label={dict.common.password}>
          <Input
            id="signup-password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            placeholder={dict.auth.passwordPlaceholder}
          />
        </Field>
        <Field id="signup-confirm" label={dict.auth.confirmPassword}>
          <Input
            id="signup-confirm"
            name="confirm_password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            placeholder={dict.auth.passwordPlaceholder}
          />
        </Field>
        <FormError message={state.status === "error" ? state.message : undefined} />
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? dict.common.loading : dict.auth.signupCta}
          {!pending ? <ArrowUpRight className="flip-x" aria-hidden="true" /> : null}
        </Button>
      </form>

      <p className="mt-6 text-center text-[12.5px] text-muted">
        {dict.auth.hasAccount}{" "}
        <Link
          href={`/login${next !== "/dashboard" ? `?next=${encodeURIComponent(next)}` : ""}`}
          className="font-medium text-ink underline-offset-4 hover:underline"
        >
          {dict.auth.loginLink}
        </Link>
      </p>
    </div>
  );
}

export function ForgotPasswordForm({ dict }: { dict: Dictionary }) {
  const [state, formAction, pending] = useActionState(
    requestPasswordResetAction,
    initialAuthState,
  );

  if (state.status === "success") {
    return (
      <div>
        <span className="grid size-12 place-items-center rounded-full bg-accent-soft text-[#4332e0]">
          <Mail className="size-5" aria-hidden="true" />
        </span>
        <h1 className="mt-6 text-[clamp(1.8rem,4vw,2.5rem)] font-[family-name:var(--font-alexandria)] font-extrabold leading-[1.18] tracking-[-0.03em] text-ink">
          {dict.auth.resetSentTitle}
        </h1>
        <p className="mt-3 text-[13.5px] leading-relaxed text-muted">
          {dict.auth.resetSentBody}
        </p>
        <Button asChild variant="outline" className="mt-7 w-full">
          <Link href="/login">{dict.auth.backToLogin}</Link>
        </Button>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-[clamp(2rem,4vw,2.8rem)] font-[family-name:var(--font-alexandria)] font-extrabold leading-[1.18] tracking-[-0.03em] text-ink">
        {dict.auth.forgotTitle}
      </h1>
      <p className="mt-3 text-[13.5px] leading-relaxed text-muted">
        {dict.auth.forgotSubtitle}
      </p>
      <form action={formAction} className="mt-7 space-y-5">
        <Field id="forgot-email" label={dict.common.email}>
          <Input
            id="forgot-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder={dict.auth.emailPlaceholder}
          />
        </Field>
        <FormError message={state.status === "error" ? state.message : undefined} />
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? dict.common.loading : dict.auth.forgotCta}
        </Button>
        <Link
          href="/login"
          className="block text-center text-[12.5px] text-muted underline-offset-4 hover:text-ink hover:underline"
        >
          {dict.auth.backToLogin}
        </Link>
      </form>
    </div>
  );
}

export function ResetPasswordForm({
  dict,
  hasSession,
}: {
  dict: Dictionary;
  hasSession: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    updatePasswordAction,
    initialAuthState,
  );

  return (
    <div>
      <h1 className="text-[clamp(2rem,4vw,2.8rem)] font-[family-name:var(--font-alexandria)] font-extrabold leading-[1.18] tracking-[-0.03em] text-ink">
        {dict.auth.resetTitle}
      </h1>
      <p className="mt-3 text-[13.5px] leading-relaxed text-muted">
        {dict.auth.resetSubtitle}
      </p>
      {!hasSession ? (
        <div className="mt-6 space-y-4 rounded-xl border border-line-strong bg-surface p-4">
          <p className="text-[12.5px] leading-relaxed text-muted">
            {dict.auth.sessionExpired}
          </p>
          <Button asChild variant="outline" className="w-full">
            <Link href="/forgot-password">{dict.auth.forgotCta}</Link>
          </Button>
        </div>
      ) : (
        <form action={formAction} className="mt-7 space-y-5">
          <Field id="reset-password" label={dict.auth.resetTitle}>
            <Input
              id="reset-password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              placeholder={dict.auth.passwordPlaceholder}
            />
          </Field>
          <Field id="reset-confirm" label={dict.auth.confirmPassword}>
            <Input
              id="reset-confirm"
              name="confirm_password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              placeholder={dict.auth.passwordPlaceholder}
            />
          </Field>
          <FormError message={state.status === "error" ? state.message : undefined} />
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? dict.common.loading : dict.auth.resetCta}
          </Button>
        </form>
      )}
    </div>
  );
}
