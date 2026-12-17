import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignupForm } from "@/components/auth/auth-forms";
import { getDictionary, getLocale } from "@/lib/i18n";
import { getSupabaseConfig } from "@/lib/env";
import { safeNextPath } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const dict = getDictionary(await getLocale());
  return { title: dict.auth.signupTitle };
}

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const params = await searchParams;
  const configured = Boolean(getSupabaseConfig());

  return (
    <AuthShell dict={dict} locale={locale} configured={configured}>
      <SignupForm dict={dict} next={safeNextPath(params.next ?? "/dashboard")} />
    </AuthShell>
  );
}
