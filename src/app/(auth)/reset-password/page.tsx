import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/auth-forms";
import { getDictionary, getLocale } from "@/lib/i18n";
import { getSupabaseConfig } from "@/lib/env";
import { getAuthContext } from "@/lib/supabase/auth";

export async function generateMetadata(): Promise<Metadata> {
  const dict = getDictionary(await getLocale());
  return { title: dict.auth.resetTitle };
}

export default async function ResetPasswordPage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const configured = Boolean(getSupabaseConfig());
  const auth = await getAuthContext().catch(() => null);

  return (
    <AuthShell dict={dict} locale={locale} configured={configured}>
      <ResetPasswordForm dict={dict} hasSession={Boolean(auth)} />
    </AuthShell>
  );
}
