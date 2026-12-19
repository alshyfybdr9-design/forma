"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Sparkles } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries/ar";
import {
  MAX_PROMPT_LENGTH,
  MIN_PROMPT_LENGTH,
  PENDING_PROMPT_KEY,
  PROMPT_EVENT,
} from "@/lib/prompt";
import { cn } from "@/lib/utils";

export function HeroComposer({
  dict,
  authed,
}: {
  dict: Dictionary;
  authed: boolean;
}) {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(PENDING_PROMPT_KEY);
    // localStorage is unavailable during SSR, so restore the draft after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydration-safe draft restore
    if (saved) setPrompt(saved);

    function onUsePrompt(event: Event) {
      const detail = (event as CustomEvent<{ prompt?: string }>).detail;
      if (!detail?.prompt) return;
      setPrompt(detail.prompt.slice(0, MAX_PROMPT_LENGTH));
      setError(null);
      areaRef.current?.focus({ preventScroll: true });
    }

    window.addEventListener(PROMPT_EVENT, onUsePrompt);
    return () => window.removeEventListener(PROMPT_EVENT, onUsePrompt);
  }, []);

  function submit() {
    const value = prompt.trim();
    if (value.length < MIN_PROMPT_LENGTH) {
      setError(dict.landing.promptRequired);
      areaRef.current?.focus();
      return;
    }
    setError(null);
    window.localStorage.setItem(PENDING_PROMPT_KEY, value);
    router.push(authed ? "/dashboard/new" : "/signup?next=/dashboard/new");
  }

  return (
    <div className="w-full">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        className={cn(
          "group relative rounded-[24px] border bg-white/95 p-2 text-start shadow-[0_20px_55px_-30px_rgba(41,30,120,.35)] transition-all duration-300 backdrop-blur",
          focused ? "border-accent/35 ring-4 ring-accent/10" : "border-line-strong",
        )}
      >
        <div className="flex items-center justify-between px-3 pt-2.5 pb-1">
          <label
            htmlFor="hero-prompt"
            className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-muted"
          >
            <Sparkles className="size-3.5 text-ink/60" aria-hidden="true" />
            {dict.landing.promptLabel}
          </label>
          <span className="text-[11px] tabular-nums text-muted/60" aria-hidden="true">
            {prompt.length}/{MAX_PROMPT_LENGTH}
          </span>
        </div>
        <textarea
          id="hero-prompt"
          ref={areaRef}
          value={prompt}
          onChange={(event) => {
            setPrompt(event.target.value.slice(0, MAX_PROMPT_LENGTH));
            if (error) setError(null);
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
              event.preventDefault();
              submit();
            }
          }}
          rows={4}
          placeholder={dict.landing.promptPlaceholder}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "hero-prompt-error" : "hero-prompt-hint"}
          className="block w-full resize-none border-0 bg-transparent px-3 py-2 text-[15px] leading-relaxed text-ink outline-none placeholder:text-muted/55 sm:text-base"
        />
        <div className="flex flex-col gap-3 px-2 pb-1 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-1 text-[11px] text-muted/70">
              {dict.landing.examplesLabel}
            </span>
            {dict.landing.examples.map((example, index) => (
              <button
                key={example}
                type="button"
                onClick={() => {
                  setPrompt(
                    (
                      dict.landing.examplePrompts[index] ?? example
                    ).slice(0, MAX_PROMPT_LENGTH),
                  );
                  areaRef.current?.focus();
                }}
                className="rounded-full border border-line bg-white px-2.5 py-1 text-[11px] text-muted transition-colors hover:border-[#cfc6ff] hover:bg-accent-soft/50 hover:text-[#4332e0]"
              >
                {example}
              </button>
            ))}
          </div>
          <button
            type="submit"
            className="group/btn inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-accent px-6 text-sm font-semibold text-white shadow-[0_10px_24px_-12px_rgba(91,75,255,.85)] transition-all hover:-translate-y-[1px] hover:bg-accent-strong active:scale-[0.99]"
          >
            {authed ? dict.landing.promptCta : dict.landing.promptCtaAuth}
            <ArrowUpRight
              className="size-4 flip-x transition-transform duration-300 group-hover/btn:-translate-y-0.5"
              aria-hidden="true"
            />
          </button>
        </div>
      </form>
      {error ? (
        <p
          id="hero-prompt-error"
          role="alert"
          className="mt-2 px-2 text-[12px] text-danger"
        >
          {error}
        </p>
      ) : (
        <p id="hero-prompt-hint" className="mt-2.5 px-2 text-[12px] text-muted">
          {dict.landing.promptHint}
        </p>
      )}
      <p className="mt-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-[11.5px] text-muted/80">
        {dict.landing.trust.split(" · ").map((item, index) => (
          <span key={item} className="inline-flex items-center gap-2">
            {index > 0 ? (
              <span className="size-1 rounded-full bg-line-strong" aria-hidden="true" />
            ) : null}
            {item}
          </span>
        ))}
      </p>
    </div>
  );
}
