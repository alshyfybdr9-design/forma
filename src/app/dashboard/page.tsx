import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  Coins,
  FolderOpen,
  Gift,
  Minus,
  PenLine,
  Plus,
  RefreshCw,
  Sparkles,
  Wand2,
} from "lucide-react";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { ProjectCard } from "@/components/dashboard/project-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requireUser, ensureProfile } from "@/lib/supabase/auth";
import { listProjects, getTransactions } from "@/lib/projects/repository";
import { planConfig } from "@/lib/plans";
import { getDictionary, getLocale, interpolate } from "@/lib/i18n";
import { formatNumber, formatShortDate, initials } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n/dictionaries/ar";
import type { TransactionType } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const dict = getDictionary(await getLocale());
  return { title: dict.common.dashboard };
}

const TRANSACTION_ICONS: Record<TransactionType, typeof Coins> = {
  spend: Minus,
  grant: Gift,
  refund: RefreshCw,
  reset: Sparkles,
  adjustment: PenLine,
};

function transactionLabel(dict: Dictionary, type: TransactionType): string {
  switch (type) {
    case "spend":
      return dict.dashboard.transactionGeneration;
    case "grant":
      return dict.dashboard.transactionGrant;
    case "refund":
      return dict.dashboard.transactionRefund;
    case "reset":
      return dict.dashboard.transactionReset;
    default:
      return dict.dashboard.transactionGrant;
  }
}

export default async function DashboardPage() {
  const { supabase, user } = await requireUser();
  const profile = await ensureProfile({ supabase, user });
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const [projects, transactions] = await Promise.all([
    listProjects(supabase, user.id),
    getTransactions(supabase, user.id, 6),
  ]);

  const plan = planConfig(profile.plan);
  const name = profile.full_name?.trim() || user.email?.split("@")[0] || dict.dashboard.welcomeAnon;
  const atLimit = projects.length >= plan.maxProjects;
  const remainingRatio = Math.max(
    0,
    Math.min(1, profile.credits_balance / Math.max(1, plan.monthlyCredits)),
  );
  const planLabel = dict.plans[profile.plan];

  return (
    <div className="min-h-dvh bg-canvas">
      <DashboardHeader dict={dict} locale={locale} profile={profile} />

      <main className="container-forma pb-16 pt-8 lg:pt-12">
        <section className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">
              <span className="size-1.5 rounded-full bg-accent-strong" aria-hidden="true" />
              {dict.common.tagline}
            </p>
            <h1 className="mt-3 text-[clamp(2rem,4vw,3.1rem)] font-light leading-[1.05] tracking-[-0.035em]">
              {dict.dashboard.welcome}{" "}
              <span className="font-serif italic">{name}</span>
            </h1>
            <p className="mt-2 max-w-lg text-[14px] leading-relaxed text-muted">
              {dict.dashboard.subtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline">
              <Link href="/dashboard/settings">
                <Sparkles aria-hidden="true" />
                {dict.dashboard.managePlan}
              </Link>
            </Button>
            <Button asChild variant="accent">
              <Link href="/dashboard/new">
                <Plus aria-hidden="true" />
                {dict.dashboard.newWebsite}
              </Link>
            </Button>
          </div>
        </section>

        <div className="mt-9 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <section aria-labelledby="projects-heading">
            <div className="flex items-end justify-between gap-4 border-b border-line pb-3">
              <div>
                <h2 id="projects-heading" className="text-[15px] font-medium">
                  {dict.dashboard.projectsTitle}
                </h2>
                <p className="mt-0.5 text-[12px] text-muted">
                  {interpolate(dict.dashboard.projectsCount, {
                    count: projects.length,
                    limit: plan.maxProjects,
                  })}
                </p>
              </div>
              <Link
                href="/dashboard/new"
                className="inline-flex items-center gap-1 text-[12px] font-medium text-muted transition-colors hover:text-ink"
              >
                {dict.dashboard.newWebsite}
                <ArrowUpRight className="size-3.5 flip-x" aria-hidden="true" />
              </Link>
            </div>

            {projects.length === 0 ? (
              <div className="relative mt-6 overflow-hidden rounded-3xl border border-dashed border-line-strong bg-surface/60 px-6 py-14 text-center sm:px-10 sm:py-20">
                <div
                  className="pointer-events-none absolute inset-0 opacity-60"
                  style={{
                    backgroundImage:
                      "radial-gradient(circle at 50% 0%, rgba(201,243,106,0.28), transparent 55%)",
                  }}
                  aria-hidden="true"
                />
                <div className="relative mx-auto flex size-12 items-center justify-center rounded-full border border-line-strong bg-canvas">
                  <Wand2 className="size-5" aria-hidden="true" />
                </div>
                <h3 className="relative mt-5 text-xl font-light tracking-tight">
                  {dict.dashboard.noProjects}
                </h3>
                <p className="relative mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-muted">
                  {dict.dashboard.noProjectsBody}
                </p>
                <Button asChild variant="accent" className="relative mt-6">
                  <Link href="/dashboard/new">
                    <Plus aria-hidden="true" />
                    {dict.dashboard.createFirst}
                  </Link>
                </Button>
              </div>
            ) : (
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {projects.map((project) => (
                  <ProjectCard
                    key={project.id}
                    project={project}
                    dict={dict}
                    locale={locale}
                  />
                ))}
              </div>
            )}

            {atLimit ? (
              <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-line bg-accent-soft/70 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5">
                  <FolderOpen className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-[13px] font-medium">{dict.dashboard.limitTitle}</p>
                    <p className="mt-0.5 text-[12px] text-ink/65">
                      {interpolate(dict.dashboard.limitBody, { limit: plan.maxProjects })}
                    </p>
                  </div>
                </div>
                <Button asChild size="sm" variant="outline" className="shrink-0">
                  <Link href="/dashboard/settings#plan">{dict.dashboard.managePlan}</Link>
                </Button>
              </div>
            ) : null}
          </section>

          <aside className="space-y-4 lg:sticky lg:top-24">
            <Card className="overflow-hidden">
              <div className="border-b border-line bg-ink px-5 pb-5 pt-5 text-canvas">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.2em] text-canvas/45">
                      {dict.dashboard.planLabel}
                    </p>
                    <p className="mt-1 text-lg font-light">{planLabel}</p>
                  </div>
                  <span className="grid size-9 place-items-center rounded-full border border-canvas/15 bg-canvas/[0.06]">
                    <Coins className="size-4" aria-hidden="true" />
                  </span>
                </div>
                <div className="mt-5 flex items-baseline gap-2">
                  <span className="text-[2.1rem] font-light leading-none tabular-nums">
                    {formatNumber(profile.credits_balance, locale)}
                  </span>
                  <span className="text-[11px] text-canvas/50">
                    {interpolate(dict.dashboard.creditsOf, {
                      total: formatNumber(plan.monthlyCredits, locale),
                    })}
                  </span>
                </div>
                <div className="mt-3 h-1 overflow-hidden rounded-full bg-canvas/15">
                  <div
                    className="h-full rounded-full bg-accent transition-[width] duration-500"
                    style={{ width: `${remainingRatio * 100}%` }}
                  />
                </div>
                <p className="mt-2 text-[11px] text-canvas/45">
                  {dict.dashboard.creditsRemaining}
                </p>
              </div>
              <div className="divide-y divide-line">
                <div className="flex items-center justify-between px-5 py-3 text-[12px]">
                  <span className="text-muted">{dict.dashboard.projectsLimitLabel}</span>
                  <span className="font-medium tabular-nums">
                    {projects.length} / {plan.maxProjects}
                  </span>
                </div>
                <div className="flex items-center justify-between px-5 py-3 text-[12px]">
                  <span className="text-muted">{dict.dashboard.creditsLabel}</span>
                  <span className="font-medium tabular-nums">
                    {formatNumber(profile.credits_balance, locale)}
                  </span>
                </div>
                <div className="px-5 py-3.5">
                  <Button asChild variant="outline" size="sm" className="w-full">
                    <Link href="/dashboard/settings#plan">{dict.dashboard.managePlan}</Link>
                  </Button>
                </div>
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-[13px] font-medium">{dict.dashboard.usageCredits}</h2>
                <Badge variant="muted" className="text-[10px]">
                  {planLabel}
                </Badge>
              </div>
              {transactions.length === 0 ? (
                <p className="mt-4 text-[12px] text-muted">{dict.dashboard.noTransactions}</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {transactions.map((transaction) => {
                    const Icon = TRANSACTION_ICONS[transaction.transaction_type];
                    const positive = transaction.amount > 0;
                    return (
                      <li key={transaction.id} className="flex items-start gap-2.5">
                        <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-ink/[0.05] text-muted">
                          <Icon className="size-3" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12px]">
                            {transaction.description ||
                              transactionLabel(dict, transaction.transaction_type)}
                          </p>
                          <p className="mt-0.5 text-[10.5px] text-muted">
                            {formatShortDate(transaction.created_at, locale)}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 text-[11px] font-medium tabular-nums ${
                            positive ? "text-success" : "text-muted"
                          }`}
                        >
                          {positive ? "+" : ""}
                          {formatNumber(transaction.amount, locale)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>

            <div className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[11px] text-muted">
              <span className="grid size-6 place-items-center rounded-full bg-ink text-[9px] font-medium text-canvas">
                {initials(profile.full_name, profile.email)}
              </span>
              <span className="truncate">{profile.email}</span>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
