"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Languages } from "lucide-react";
import { setLocale } from "@/lib/i18n/actions";
import type { Locale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

export function LanguageToggle({
  locale,
  className,
  compact = false,
}: {
  locale: Locale;
  className?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const next: Locale = locale === "ar" ? "en" : "ar";

  function switchLocale() {
    startTransition(async () => {
      await setLocale(next);
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={switchLocale}
      disabled={pending}
      aria-label={next === "ar" ? "التبديل إلى العربية" : "Switch to English"}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium text-muted transition-colors hover:bg-ink/[0.05] hover:text-ink disabled:opacity-50",
        className,
      )}
    >
      <Languages className="size-3.5" aria-hidden="true" />
      <span className={compact ? undefined : "hidden sm:inline"}>
        {next === "ar" ? "العربية" : "English"}
      </span>
      <span className={compact ? undefined : "sm:hidden"}>
        {next === "ar" ? "ع" : "EN"}
      </span>
    </button>
  );
}
