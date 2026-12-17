"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { setLocale } from "@/lib/i18n/actions";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/ar";

export function LanguageSettings({
  locale,
  dict,
}: {
  locale: Locale;
  dict: Dictionary;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const options: { value: Locale; label: string }[] = [
    { value: "ar", label: dict.common.arabic },
    { value: "en", label: dict.common.english },
  ];

  function choose(next: Locale) {
    if (next === locale) return;
    startTransition(async () => {
      await setLocale(next);
      router.refresh();
    });
  }

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {options.map((option) => {
        const active = option.value === locale;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => choose(option.value)}
            disabled={pending}
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-start text-[13px] transition-colors ${
              active
                ? "border-ink/30 bg-accent-soft/60 text-ink"
                : "border-line bg-canvas/50 text-muted hover:border-line-strong hover:text-ink"
            }`}
            aria-pressed={active}
          >
            <span>{option.label}</span>
            {active ? <Check className="size-4" aria-hidden="true" /> : null}
          </button>
        );
      })}
    </div>
  );
}
