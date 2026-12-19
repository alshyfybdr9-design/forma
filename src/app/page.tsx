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
          className="relative scroll-mt-24 overflow-hidden pb-16 pt-14 md:pb-24 md:pt-24"
        >
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute -top-36 end-[-8rem] size-[34rem] rounded-full bg-[radial-gradient(circle,rgba(255,212,71,.30),rgba(255,212,71,0)_68%)]" />
            <div className="absolute -bottom-40 start-[-10rem] size-[36rem] rounded-full bg-[radial-gradient(circle,rgba(255,122,69,.16),rgba(255,122,69,0)_68%)]" />
            <div className="hero-grid absolute inset-x-0 top-0 h-[42rem]" />
          </div>
          <div className="container-forma relative">
            <div className="mx-auto max-w-4xl text-center">
              <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white/90 px-3 py-1.5 text-[12px] font-medium text-ink-soft shadow-[0_1px_2px_rgba(22,18,63,.05)] backdrop-blur">
                <span className="grid size-6 place-items-center rounded-full bg-[#fff2ec] text-[#ff7a45]">
                  <Sparkles className="size-3.5" aria-hidden="true" />
                </span>
                {dict.landing.badge}
              </span>

              <h1 className="mt-7 text-[clamp(2.6rem,7.2vw,5.8rem)] font-[family-name:var(--font-alexandria)] font-extrabold leading-[1.18] tracking-[-0.03em] text-ink">
                {dict.landing.headline}
                <br />
                <span className="relative inline-block text-accent">
                  {dict.landing.headlineAccent}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 320 12"
                    preserveAspectRatio="none"
                    className="absolute -bottom-2 start-0 h-3 w-full text-[#ff7a45] md:-bottom-3"
                  >
                    <path
                      d="M2 8.5C78 3.5 186 2.5 318 6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="4.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </h1>

              <p className="mx-auto mt-7 max-w-2xl text-[16px] leading-[1.95] text-muted md:text-[17px]">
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
              <div className="absolute -inset-x-8 top-10 bottom-0 -z-10 rounded-[3rem] bg-[radial-gradient(ellipse_at_center,rgba(91,75,255,0.16),transparent_62%)] blur-2xl" />
              <figure className="relative mx-auto overflow-hidden rounded-[28px] border border-line bg-white/90 p-2.5 shadow-[0_40px_90px_-40px_rgba(41,30,120,.45)] backdrop-blur md:p-3">
                <div className="flex items-center justify-between px-3 py-2.5 md:px-4">
                  <div className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full bg-[#ff9d7e]" />
                    <span className="size-2.5 rounded-full bg-[#ffd95e]" />
                    <span className="size-2.5 rounded-full bg-[#8ce0bd]" />
                  </div>
                  <span className="rounded-full border border-line bg-white px-3 py-1 text-[10px] font-medium text-muted shadow-sm">
                    forma.site / tavola
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e1fbf0] px-2.5 py-1 text-[10px] font-semibold text-[#0c7c57]">
                    <span className="size-1.5 rounded-full bg-[#12b47e]" />
                    {dict.workspace.previewTitle}
                  </span>
                </div>
                <div className="aspect-[16/9] w-full overflow-hidden rounded-[20px] border border-line bg-white">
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
                <h2 className="mt-4 max-w-lg text-[clamp(2rem,4vw,3.2rem)] font-[family-name:var(--font-alexandria)] font-extrabold leading-[1.2] tracking-[-0.03em] text-ink">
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
                <h2 className="mt-4 max-w-md text-[clamp(2rem,4vw,3.2rem)] font-[family-name:var(--font-alexandria)] font-extrabold leading-[1.2] tracking-[-0.03em] text-ink">
                  {dict.landing.how.title}
                </h2>
                <p className="mt-6 max-w-sm text-[13.5px] leading-[1.8] text-muted">
                  {dict.landing.subheadline}
                </p>
                <Link
                  href={authed ? "/#build" : "/signup"}
                  className="mt-8 inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-white shadow-[0_10px_24px_-12px_rgba(91,75,255,.85)] transition-all hover:-translate-y-[1px] hover:bg-accent-strong"
                >
                  {dict.landing.promptCtaAuth}
                  <ArrowUpRight className="size-4 flip-x" aria-hidden="true" />
                </Link>
              </div>
              <ol className="divide-y divide-line border-y border-line">
                {dict.landing.how.steps.map((step, index) => (
                  <li key={step.title} className="grid gap-3 py-7 sm:grid-cols-[4rem_1fr] sm:gap-6">
                    <span className="font-[family-name:var(--font-alexandria)] text-3xl font-extrabold text-accent/35">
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
                <h2 className="mt-4 max-w-xl text-[clamp(2rem,4vw,3.2rem)] font-[family-name:var(--font-alexandria)] font-extrabold leading-[1.2] tracking-[-0.03em] text-white">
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
            <div className="relative overflow-hidden rounded-[36px] border border-[#d9d2ff] bg-[linear-gradient(140deg,#1b1457_0%,#2d227c_55%,#5b4bff_120%)] px-6 py-14 text-center text-white shadow-[0_40px_80px_-40px_rgba(34,26,99,.65)] md:px-16 md:py-20">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_12%_12%,rgba(255,122,69,.28),transparent_32%),radial-gradient(circle_at_90%_90%,rgba(255,212,71,.18),transparent_32%)]" />
              <div className="relative">
                <h2 className="mx-auto max-w-2xl text-[clamp(2rem,4.4vw,3.6rem)] font-[family-name:var(--font-alexandria)] font-extrabold leading-[1.18] tracking-[-0.03em] text-white">
                  {dict.landing.headline} {dict.landing.headlineAccent}
                </h2>
                <p className="mx-auto mt-5 max-w-xl text-[14px] leading-[1.9] text-white/72">
                  {dict.landing.subheadline}
                </p>
                <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                  <Link
                    href={authed ? "/#build" : "/signup"}
                    className="inline-flex h-12 items-center gap-2 rounded-full bg-accent px-7 text-sm font-semibold text-white shadow-[0_10px_24px_-12px_rgba(91,75,255,.85)] transition-all hover:-translate-y-[1px] hover:bg-accent-strong"
                  >
                    {dict.landing.promptCta}
                    <ArrowUpRight className="size-4 flip-x" aria-hidden="true" />
                  </Link>
                  <a
                    href="#templates"
                    className="inline-flex h-12 items-center rounded-full border border-line-strong bg-white px-7 text-sm font-semibold text-ink transition-all hover:-translate-y-[1px] hover:bg-accent-soft/40"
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
