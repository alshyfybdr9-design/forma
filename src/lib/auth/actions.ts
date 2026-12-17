"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseConfig, getAppUrl } from "@/lib/env";
import { getDictionary, getLocale } from "@/lib/i18n";
import { safeNextPath } from "@/lib/utils";
import type { AuthState } from "./state";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function authMessages() {
  const locale = await getLocale();
  return { locale, d: getDictionary(locale).auth };
}

export async function signInAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const { d } = await authMessages();
  if (!getSupabaseConfig()) {
    return { status: "error", code: "NOT_CONFIGURED", message: d.setupBody };
  }

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = safeNextPath(String(formData.get("next") ?? "/dashboard"));

  if (!EMAIL_PATTERN.test(email)) {
    return { status: "error", code: "INVALID_EMAIL", message: d.invalidEmail };
  }
  if (!password) {
    return { status: "error", code: "INVALID_CREDENTIALS", message: d.invalidCredentials };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { status: "error", code: "NOT_CONFIGURED", message: d.setupBody };
  }

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    const message = error.message.toLowerCase();
    if (message.includes("email not confirmed")) {
      return { status: "error", code: "EMAIL_NOT_CONFIRMED", message: d.emailNotConfirmed };
    }
    if (message.includes("rate limit") || message.includes("too many")) {
      return { status: "error", code: "RATE_LIMITED", message: d.rateLimited };
    }
    return { status: "error", code: "INVALID_CREDENTIALS", message: d.invalidCredentials };
  }

  redirect(next);
}

export async function signUpAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const { d } = await authMessages();
  if (!getSupabaseConfig()) {
    return { status: "error", code: "NOT_CONFIGURED", message: d.setupBody };
  }

  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm_password") ?? "");
  const next = safeNextPath(String(formData.get("next") ?? "/dashboard"));

  if (!fullName) {
    return { status: "error", code: "NAME_REQUIRED", message: d.nameRequired };
  }
  if (fullName.length > 120) {
    return { status: "error", code: "NAME_REQUIRED", message: d.nameRequired };
  }
  if (!EMAIL_PATTERN.test(email)) {
    return { status: "error", code: "INVALID_EMAIL", message: d.invalidEmail };
  }
  if (password.length < 8) {
    return { status: "error", code: "PASSWORD_TOO_SHORT", message: d.passwordTooShort };
  }
  if (password !== confirm) {
    return { status: "error", code: "PASSWORD_MISMATCH", message: d.passwordMismatch };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { status: "error", code: "NOT_CONFIGURED", message: d.setupBody };
  }

  const callback = `${getAppUrl()}/auth/callback?next=${encodeURIComponent(next)}`;
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: callback,
    },
  });

  if (error) {
    const message = error.message.toLowerCase();
    if (message.includes("rate limit") || message.includes("too many")) {
      return { status: "error", code: "RATE_LIMITED", message: d.rateLimited };
    }
    return { status: "error", code: "SIGNUP_FAILED", message: d.genericError };
  }

  if (data.session) {
    redirect(next);
  }

  return {
    status: "success",
    code: "CHECK_EMAIL",
    message: d.checkEmailBody,
    email,
  };
}

export async function requestPasswordResetAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const { d } = await authMessages();
  if (!getSupabaseConfig()) {
    return { status: "error", code: "NOT_CONFIGURED", message: d.setupBody };
  }

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email)) {
    return { status: "error", code: "INVALID_EMAIL", message: d.invalidEmail };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { status: "error", code: "NOT_CONFIGURED", message: d.setupBody };
  }

  // Always return success to prevent account enumeration.
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${getAppUrl()}/auth/callback?next=${encodeURIComponent("/reset-password")}`,
  });

  return {
    status: "success",
    code: "RESET_SENT",
    message: d.resetSentBody,
    email,
  };
}

export async function updatePasswordAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const { d } = await authMessages();
  if (!getSupabaseConfig()) {
    return { status: "error", code: "NOT_CONFIGURED", message: d.setupBody };
  }

  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm_password") ?? "");

  if (password.length < 8) {
    return { status: "error", code: "PASSWORD_TOO_SHORT", message: d.passwordTooShort };
  }
  if (password !== confirm) {
    return { status: "error", code: "PASSWORD_MISMATCH", message: d.passwordMismatch };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { status: "error", code: "NOT_CONFIGURED", message: d.setupBody };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      status: "error",
      code: "SESSION_EXPIRED",
      message: d.genericError,
    };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return { status: "error", code: "RESET_FAILED", message: d.genericError };
  }

  redirect("/login?reset=success");
}

export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  redirect("/");
}
