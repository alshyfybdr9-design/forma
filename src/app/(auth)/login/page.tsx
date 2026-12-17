import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/auth-forms";
import { getDictionary, getLocale } from "@/lib/i18n";
import { getSupabaseConfig } from "@/lib/env";
import { safeNextPath } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const dict = getDictionary(await getLocale());
  return { title: dict.auth.loginTitle };
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    next?: string;
    auth_error?: string;
    reset?: string;
  }>;
}) {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const params = await searchParams;
  const configured = Boolean(getSupabaseConfig());
  const notice =
    params.reset === "success"
      ? "reset"
      : params.auth_error
        ? "callback"
        : undefined;

  return (
    <AuthShell dict={dict} locale={locale} configured={configured}>
      <LoginForm
        dict={dict}
        next={safeNextPath(params.next ?? "/dashboard")}
        notice={notice}
      />
    </AuthShell>
  );
}
