import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/auth-forms";
import { getDictionary, getLocale } from "@/lib/i18n";
import { getSupabaseConfig } from "@/lib/env";

export async function generateMetadata(): Promise<Metadata> {
  const dict = getDictionary(await getLocale());
  return { title: dict.auth.forgotTitle };
}

export default async function ForgotPasswordPage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const configured = Boolean(getSupabaseConfig());

  return (
    <AuthShell dict={dict} locale={locale} configured={configured}>
      <ForgotPasswordForm dict={dict} />
    </AuthShell>
  );
}
