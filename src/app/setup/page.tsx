import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Database, FileCode2, KeyRound, Terminal, Workflow } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { LanguageToggle } from "@/components/i18n/language-toggle";
import { SetupStatusPanel } from "@/components/setup/setup-status-panel";
import { getSetupStatus } from "@/lib/setup/status";
import { getDictionary, getLocale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const dict = getDictionary(await getLocale());
  return { title: dict.setup.title };
}

export default async function SetupPage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const status = await getSetupStatus();

  const steps = [
    {
      icon: Database,
      title: dict.setup.supabaseTitle,
      body: dict.setup.supabaseBody,
      code: "NEXT_PUBLIC_SUPABASE_URL=\nNEXT_PUBLIC_SUPABASE_ANON_KEY=\nSUPABASE_SERVICE_ROLE_KEY=",
    },
    {
      icon: KeyRound,
      title: dict.setup.anthropicTitle,
      body: dict.setup.anthropicBody,
      code: "AI_PROVIDER=gemini\nGEMINI_API_KEY=\nGEMINI_MODEL=gemini-3.1-flash-lite",
    },
    {
      icon: Terminal,
      title: dict.setup.databaseTitle,
      body: dict.setup.databaseBody,
      code: "-- Supabase dashboard → SQL Editor\n-- paste supabase/migrations/0001_init.sql\n-- run once",
    },
    {
      icon: Workflow,
      title: dict.setup.authTitle,
      body: dict.setup.authBody,
      code: `${status.configuration.appUrl}/auth/callback`,
    },
  ];

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="border-b border-line/70 bg-canvas/85 backdrop-blur-xl">
        <div className="container-forma flex h-16 items-center justify-between gap-4">
          <Link href="/" aria-label="FORMA">
            <Logo />
          </Link>
          <div className="flex items-center gap-2">
            <LanguageToggle locale={locale} />
            <Link
              href="/login"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-ink px-3.5 text-[13px] font-medium text-canvas transition-colors hover:bg-ink-soft"
            >
              {dict.setup.openLogin}
              <ArrowUpRight className="size-3.5 flip-x" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main className="container-forma pb-16 pt-10 lg:pt-14">
        <div className="max-w-3xl">
          <p className="eyebrow">
            <span className="size-1.5 rounded-full bg-accent-strong" aria-hidden="true" />
            {dict.common.tagline}
          </p>
          <h1 className="mt-3 text-[clamp(2rem,4.4vw,3.3rem)] font-light leading-[1.05] tracking-[-0.035em]">
            {dict.setup.title}
          </h1>
          <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-muted">
            {dict.setup.subtitle}
          </p>
        </div>

        <div className="mt-9 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="grid gap-4 sm:grid-cols-2">
            {steps.map((step, index) => (
              <div
                key={step.title}
                className="flex flex-col rounded-[24px] border border-line bg-white shadow-[0_1px_2px_rgba(22,18,63,.04)] p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="grid size-8 place-items-center rounded-full bg-ink text-canvas">
                    <step.icon className="size-3.5" aria-hidden="true" />
                  </span>
                  <span className="font-serif text-lg italic text-muted/60">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </div>
                <h2 className="mt-4 text-[13.5px] font-medium">{step.title}</h2>
                <p className="mt-1 flex-1 text-[12px] leading-relaxed text-muted">{step.body}</p>
                <pre className="mt-4 overflow-x-auto rounded-xl border border-line bg-canvas/70 p-3 text-[10.5px] leading-relaxed text-ink/75">
                  <code dir="ltr">{step.code}</code>
                </pre>
              </div>
            ))}

            <div className="rounded-2xl border border-line bg-ink p-5 text-canvas sm:col-span-2">
              <div className="flex items-start gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-canvas/10">
                  <FileCode2 className="size-3.5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-[13.5px] font-medium">{dict.setup.envTitle}</h2>
                  <p className="mt-1 text-[12px] leading-relaxed text-canvas/60">
                    {dict.setup.docsHint}
                  </p>
                  <p className="mt-2 text-[11px] text-canvas/40" dir="ltr">
                    cp .env.example .env.local &nbsp;·&nbsp; npm run dev
                  </p>
                </div>
              </div>
            </div>
          </div>

          <aside className="lg:sticky lg:top-24">
            <SetupStatusPanel initial={status} dict={dict} locale={locale} />
          </aside>
        </div>
      </main>
    </div>
  );
}
