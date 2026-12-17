import Link from "next/link";
import { ArrowUpRight, Check, Sparkles } from "lucide-react";
import { SiteHeader } from "@/components/marketing/site-header";
import { HeroComposer } from "@/components/marketing/hero-composer";
import { NewProjectForm } from "@/components/dashboard/new-project-form";
import { TemplateGrid } from "@/components/marketing/template-grid";
import {
  FaqSection,
  PricingSection,
  SiteFooter,
} from "@/components/marketing/sections";
import { SiteMock } from "@/components/marketing/site-mock";
import { getDictionary, getLocale } from "@/lib/i18n";
import { getAuthContext, ensureProfile } from "@/lib/supabase/auth";
import { listProjects } from "@/lib/projects/repository";
import { getSalesEmail, getConfigurationStatus } from "@/lib/env";
import { PLAN_CONFIG, planConfig, creditsForGeneration } from "@/lib/plans";
import { formatNumber } from "@/lib/utils";

export default async function LandingPage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const salesEmail = getSalesEmail();
  const auth = await getAuthContext().catch(() => null);
  const authed = Boolean(auth);
  const profile = auth ? await ensureProfile({ supabase: auth.supabase, user: auth.user }) : null;
  const projects = auth ? await listProjects(auth.supabase, auth.user.id) : [];
  const config = getConfigurationStatus();
  const plan = planConfig(profile?.plan);

  return (
    <div className="min-h-dvh">
      <SiteHeader dict={dict} locale={locale} authed={authed} />

      <main>
        {/* Hero */}
        <section
          id="build"
          className="noise relative scroll-mt-24 overflow-hidden pb-16 pt-14 md:pb-24 md:pt-24"
        >
          <div className="hero-grid pointer-events-none absolute inset-x-0 top-0 h-[38rem]" />
          <div className="container-forma relative">
            <div className="mx-auto max-w-4xl text-center">
              <span className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface/70 px-3 py-1.5 text-[11px] font-medium text-muted backdrop-blur">
                <span className="relative flex size-1.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent-strong opacity-60" />
                  <span className="relative inline-flex size-1.5 rounded-full bg-accent-strong" />
                </span>
                {dict.landing.badge}
              </span>

              <h1 className="mt-7 text-[clamp(2.7rem,7.4vw,6rem)] font-light leading-[1.02] tracking-[-0.045em]">
                {dict.landing.headline}
                <br />
                <span className="relative inline-block">
                  {dict.landing.headlineAccent}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 320 12"
                    preserveAspectRatio="none"
                    className="absolute -bottom-2 start-0 h-2.5 w-[36%] text-accent-strong md:-bottom-3"
                  >
                    <path
                      d="M2 8.5C78 3.5 186 2.5 318 6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </h1>

              <p className="mx-auto mt-7 max-w-2xl text-[15px] leading-[1.8] text-muted md:text-[16.5px]">
                {dict.landing.subheadline}
              </p>
            </div>

            <div className="mx-auto mt-10 w-full max-w-3xl md:mt-12">
              {authed && profile ? (
                <div className="rounded-2xl border border-line-strong bg-surface p-4 shadow-[0_1px_0_rgba(255,255,255,0.7)_inset,0_20px_50px_-30px_rgba(23,23,15,0.35)] md:p-5">
                  <div className="mb-4 flex items-center justify-between gap-3 border-b border-line pb-4">
                    <div>
                      <p className="text-[13px] font-medium">{locale === "ar" ? "ابدأ من هنا" : "Start here"}</p>
                      <p className="mt-0.5 text-[11px] text-muted">{locale === "ar" ? "أنشئ موقعًا جديدًا أو أعد تصميم رابط أو حوّل لقطة شاشة." : "Create a new site, redesign a URL, or turn a screenshot into a website."}</p>
                    </div>
                    <Link href="/dashboard" className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-[12px] font-medium text-ink hover:bg-ink/[0.04]">
                      {locale === "ar" ? "مشاريعي" : "My Projects"}
                      <ArrowUpRight className="size-3.5 flip-x" aria-hidden="true" />
                    </Link>
                  </div>
                  <NewProjectForm
                    dict={dict}
                    locale={locale}
                    credits={profile.credits_balance}
                    cost={creditsForGeneration()}
                    atLimit={projects.length >= plan.maxProjects}
                    limit={plan.maxProjects}
                    aiConfigured={config.aiKey}
                  />
                </div>
              ) : (
                <HeroComposer dict={dict} authed={authed} />
              )}
            </div>

            {/* Showcase */}
            <div className="relative mx-auto mt-14 max-w-5xl md:mt-20">
              <div className="absolute -inset-x-8 top-8 bottom-0 -z-10 rounded-[3rem] bg-[radial-gradient(ellipse_at_center,rgba(201,243,106,0.32),transparent_65%)] blur-2xl" />
              <figure className="site-frame relative mx-auto overflow-hidden rounded-2xl p-1.5 md:p-2">
                <div className="flex items-center justify-between px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="size-2 rounded-full bg-line-strong" />
                    <span className="size-2 rounded-full bg-line-strong" />
                    <span className="size-2 rounded-full bg-line-strong" />
                  </div>
                  <span className="rounded-full border border-line bg-canvas px-2.5 py-0.5 text-[10px] text-muted">
                    forma.site / tavola
                  </span>
                  <span className="flex items-center gap-1.5 text-[10px] text-muted">
                    <span className="size-1.5 rounded-full bg-accent-strong" />
                    {dict.workspace.previewTitle}
                  </span>
                </div>
                <div className="aspect-[16/9] w-full overflow-hidden rounded-xl border border-line">
                  <SiteMock
                    variant="restaurant"
                    locale={locale}
                    chrome={false}
                    className="h-full w-full rounded-none"
                  />
                </div>
              </figure>
              <figcaption className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[11px] text-muted">
                {[
                  dict.landing.how.steps[1]?.title,
                  dict.landing.principles.items[1]?.title,
                  dict.landing.principles.items[3]?.title,
                ].map((label) => (
                  <span key={label} className="inline-flex items-center gap-1.5">
                    <Check className="size-3 text-success" aria-hidden="true" />
                    {label}
                  </span>
                ))}
              </figcaption>
            </div>
          </div>
        </section>

        {/* Templates */}
        <section
          id="templates"
          className="scroll-mt-20 border-t border-line bg-surface/45 py-20 md:py-28"
        >
          <div className="container-forma">
            <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="eyebrow">{dict.landing.templates.eyebrow}</p>
                <h2 className="mt-4 max-w-lg text-[clamp(2rem,4vw,3.4rem)] font-light leading-[1.06] tracking-[-0.035em]">
                  {dict.landing.templates.title}
                </h2>
              </div>
              <p className="max-w-sm text-[13.5px] leading-relaxed text-muted md:text-end">
                {dict.landing.templates.subtitle}
              </p>
            </div>
            <div className="mt-12">
              <TemplateGrid dict={dict} />
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="scroll-mt-20 border-t border-line py-20 md:py-28">
          <div className="container-forma">
            <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
              <div>
                <p className="eyebrow">{dict.landing.how.eyebrow}</p>
                <h2 className="mt-4 max-w-md text-[clamp(2rem,4vw,3.4rem)] font-light leading-[1.06] tracking-[-0.035em]">
                  {dict.landing.how.title}
                </h2>
                <p className="mt-6 max-w-sm text-[13.5px] leading-[1.8] text-muted">
                  {dict.landing.subheadline}
                </p>
                <Link
                  href={authed ? "/#build" : "/signup"}
                  className="mt-8 inline-flex items-center gap-2 rounded-xl bg-ink px-5 py-3 text-sm font-medium text-canvas transition-colors hover:bg-ink-soft"
                >
                  {dict.landing.promptCtaAuth}
                  <ArrowUpRight className="size-4 flip-x" aria-hidden="true" />
                </Link>
              </div>
              <ol className="divide-y divide-line border-y border-line">
                {dict.landing.how.steps.map((step, index) => (
                  <li key={step.title} className="grid gap-3 py-7 sm:grid-cols-[4rem_1fr] sm:gap-6">
                    <span className="font-serif text-3xl italic text-muted/45">
                      0{index + 1}
                    </span>
                    <div>
                      <h3 className="text-lg font-medium tracking-tight">{step.title}</h3>
                      <p className="mt-2 max-w-md text-[13.5px] leading-[1.8] text-muted">
                        {step.body}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* Principles */}
        <section className="border-t border-line bg-ink py-20 text-canvas md:py-28">
          <div className="container-forma">
            <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="eyebrow text-canvas/45">{dict.landing.principles.eyebrow}</p>
                <h2 className="mt-4 max-w-xl text-[clamp(2rem,4vw,3.4rem)] font-light leading-[1.06] tracking-[-0.035em] text-canvas">
                  {dict.landing.principles.title}
                </h2>
              </div>
              <span className="hidden size-12 place-items-center rounded-full border border-canvas/15 text-accent md:grid">
                <Sparkles className="size-5" aria-hidden="true" />
              </span>
            </div>
            <div className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-canvas/12 bg-canvas/12 sm:grid-cols-2">
              {dict.landing.principles.items.map((item, index) => (
                <div key={item.title} className="bg-ink p-6 md:p-8">
                  <span className="font-serif text-sm italic text-accent/80">
                    0{index + 1}
                  </span>
                  <h3 className="mt-4 text-lg font-medium tracking-tight text-canvas">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 max-w-sm text-[13px] leading-[1.8] text-canvas/55">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-3 text-[11px] uppercase tracking-[0.16em] text-canvas/35">
              <span>
                {formatNumber(PLAN_CONFIG.free.monthlyCredits, locale)} {dict.common.credits}
              </span>
              <span className="size-1 rounded-full bg-canvas/20" />
              <span>{dict.common.arabic}</span>
              <span className="size-1 rounded-full bg-canvas/20" />
              <span>{dict.common.english}</span>
              <span className="size-1 rounded-full bg-canvas/20" />
              <span>HTML · CSS · JS</span>
            </div>
          </div>
        </section>

        <PricingSection dict={dict} salesEmail={salesEmail} />
        <FaqSection dict={dict} />

        {/* Closing CTA */}
        <section className="border-t border-line py-20 md:py-28">
          <div className="container-forma">
            <div className="noise relative overflow-hidden rounded-3xl border border-line bg-accent-soft px-6 py-14 text-center md:px-16 md:py-20">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_120%,rgba(201,243,106,0.7),transparent_60%)]" />
              <div className="relative">
                <h2 className="mx-auto max-w-2xl text-[clamp(2rem,4.4vw,3.8rem)] font-light leading-[1.05] tracking-[-0.04em]">
                  {dict.landing.headline} {dict.landing.headlineAccent}
                </h2>
                <p className="mx-auto mt-5 max-w-xl text-[13.5px] leading-[1.8] text-ink/60">
                  {dict.landing.subheadline}
                </p>
                <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                  <Link
                    href={authed ? "/#build" : "/signup"}
                    className="inline-flex h-12 items-center gap-2 rounded-xl bg-ink px-6 text-sm font-medium text-canvas transition-colors hover:bg-ink-soft"
                  >
                    {dict.landing.promptCta}
                    <ArrowUpRight className="size-4 flip-x" aria-hidden="true" />
                  </Link>
                  <a
                    href="#templates"
                    className="inline-flex h-12 items-center rounded-xl border border-ink/15 px-6 text-sm font-medium text-ink transition-colors hover:bg-ink/[0.04]"
                  >
                    {dict.landing.templates.eyebrow}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter dict={dict} locale={locale} />
    </div>
  );
}
