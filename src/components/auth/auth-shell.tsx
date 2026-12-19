import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { LanguageToggle } from "@/components/i18n/language-toggle";
import { SiteMock } from "@/components/marketing/site-mock";
import type { Dictionary } from "@/lib/i18n/dictionaries/ar";
import type { Locale } from "@/lib/i18n/config";

export function AuthShell({
  dict,
  locale,
  children,
  configured,
}: {
  dict: Dictionary;
  locale: Locale;
  children: React.ReactNode;
  configured: boolean;
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_0.92fr]">
      <div className="flex min-h-dvh flex-col px-5 py-5 sm:px-8">
        <header className="flex items-center justify-between">
          <Link href="/" aria-label="FORMA">
            <Logo />
          </Link>
          <LanguageToggle locale={locale} />
        </header>

        <main className="mx-auto flex w-full max-w-[26rem] flex-1 flex-col justify-center py-10">
          {!configured ? (
            <div className="mb-7 rounded-xl border border-line-strong bg-accent-soft/70 p-4">
              <p className="text-[13px] font-medium">{dict.auth.setupTitle}</p>
              <p className="mt-1 text-[12px] leading-relaxed text-ink/65">
                {dict.auth.setupBody}
              </p>
              <Link
                href="/setup"
                className="mt-3 inline-flex text-[12px] font-medium underline underline-offset-4"
              >
                {dict.auth.setupCta}
              </Link>
            </div>
          ) : null}
          {children}
        </main>

        <footer className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted/70">
          <span>© {new Date().getFullYear()} FORMA</span>
          <Link href="/" className="transition-colors hover:text-ink">
            {dict.setup.goHome}
          </Link>
          <Link href="/setup" className="transition-colors hover:text-ink">
            {dict.setup.title}
          </Link>
        </footer>
      </div>

      <aside className="relative hidden overflow-hidden bg-[#1a1450] lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(255,212,71,0.22),transparent_34%),radial-gradient(circle_at_82%_75%,rgba(91,75,255,0.35),transparent_38%)]" />
        <div className="relative flex h-full flex-col justify-between p-10 xl:p-14">
          <div className="flex items-center gap-2 text-[11px] font-medium tracking-[0.14em] text-white/55">
            <span className="size-2 rounded-full bg-[#FFD447]" />
            {dict.common.tagline}
          </div>

          <div className="mx-auto w-full max-w-lg">
            <div className="site-frame rotate-[-1.5deg] border-white/20 bg-white p-1.5 shadow-[0_50px_100px_-40px_rgba(0,0,0,0.55)]">
              <div className="aspect-[4/3] overflow-hidden rounded-xl">
                <SiteMock
                  variant="restaurant"
                  locale={locale}
                  chrome={false}
                  className="h-full w-full rounded-none"
                />
              </div>
            </div>
            <div className="mt-6 flex items-center justify-between gap-4 border-t border-white/10 pt-5">
              <div>
                <p className="font-[family-name:var(--font-alexandria)] text-xl font-bold text-white">
                  {dict.landing.templates.items[0]?.name}
                </p>
                <p className="mt-0.5 text-[12px] text-white/45">
                  {dict.landing.templates.items[0]?.category}
                </p>
              </div>
              <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] text-white/65">
                {dict.workspace.previewTitle}
              </span>
            </div>
          </div>

          <blockquote className="max-w-md text-[clamp(1.2rem,2vw,1.7rem)] font-semibold leading-[1.5] tracking-[-0.02em] text-white/85">
            “{dict.landing.templates.subtitle}”
          </blockquote>
        </div>
      </aside>
    </div>
  );
}
