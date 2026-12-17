import type { Metadata } from "next";
import { Check, Coins, CreditCard, Languages, ShieldCheck, UserRound } from "lucide-react";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { AccountForm } from "@/components/dashboard/account-form";
import { LanguageSettings } from "@/components/dashboard/language-settings";
import { BrandProfileForm } from "@/components/dashboard/brand-profile-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requireUser, ensureProfile } from "@/lib/supabase/auth";
import { getTransactions } from "@/lib/projects/repository";
import { PLAN_CONFIG, PLAN_ORDER, planConfig } from "@/lib/plans";
import { getConfigurationStatus } from "@/lib/env";
import { getDictionary, getLocale, interpolate } from "@/lib/i18n";
import { formatNumber, formatShortDate } from "@/lib/format";
import type { PlanCode } from "@/lib/plans";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const dict = getDictionary(await getLocale());
  return { title: dict.dashboard.settingsTitle };
}

function priceFor(code: PlanCode, dict: ReturnType<typeof getDictionary>): string {
  if (code === "pro") return dict.plans.proPrice;
  if (code === "business") return dict.plans.businessPrice;
  return dict.plans.freePrice;
}

function transactionText(
  dict: ReturnType<typeof getDictionary>,
  type: string,
): string {
  switch (type) {
    case "spend":
      return dict.dashboard.transactionGeneration;
    case "refund":
      return dict.dashboard.transactionRefund;
    case "reset":
      return dict.dashboard.transactionReset;
    case "grant":
      return dict.dashboard.transactionGrant;
    default:
      return dict.common.edit;
  }
}

export default async function SettingsPage() {
  const { supabase, user } = await requireUser();
  const profile = await ensureProfile({ supabase, user });
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const config = getConfigurationStatus();
  const transactions = await getTransactions(supabase, user.id, 15);
  const plan = planConfig(profile.plan);

  return (
    <div className="min-h-dvh bg-canvas">
      <DashboardHeader dict={dict} locale={locale} profile={profile} />

      <main className="container-forma pb-16 pt-8 lg:pt-12">
        <div className="max-w-2xl">
          <p className="eyebrow">
            <span className="size-1.5 rounded-full bg-accent-strong" aria-hidden="true" />
            {dict.common.account}
          </p>
          <h1 className="mt-3 text-[clamp(1.8rem,3.6vw,2.75rem)] font-light leading-[1.08] tracking-[-0.03em]">
            {dict.dashboard.settingsTitle}
          </h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
            {dict.dashboard.settingsSubtitle}
          </p>
        </div>

        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="space-y-6">
            <Card>
              <div className="flex items-center gap-2.5 border-b border-line px-5 py-4">
                <span className="grid size-7 place-items-center rounded-full bg-ink/[0.05]">
                  <UserRound className="size-3.5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-[13px] font-medium">{dict.dashboard.profileTitle}</h2>
                  <p className="text-[11px] text-muted">{dict.dashboard.profileBody}</p>
                </div>
              </div>
              <div className="p-5">
                <AccountForm
                  dict={dict}
                  initialName={profile.full_name ?? ""}
                  email={profile.email}
                />
              </div>
            </Card>

            <Card>
              <div className="flex items-center gap-2.5 border-b border-line px-5 py-4">
                <span className="grid size-7 place-items-center rounded-full bg-ink/[0.05]">
                  <Languages className="size-3.5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-[13px] font-medium">{dict.dashboard.languageTitle}</h2>
                  <p className="text-[11px] text-muted">{dict.dashboard.languageBody}</p>
                </div>
              </div>
              <div className="p-5">
                <LanguageSettings locale={locale} dict={dict} />
              </div>
            </Card>

            <Card>
              <div className="flex items-center gap-2.5 border-b border-line px-5 py-4">
                <span className="grid size-7 place-items-center rounded-full bg-ink/[0.05]">
                  <ShieldCheck className="size-3.5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-[13px] font-medium">{locale === "ar" ? "هوية العلامة" : "Brand profile"}</h2>
                  <p className="text-[11px] text-muted">{locale === "ar" ? "ذاكرة علامة تجارية تُستخدم في مشاريعك الجديدة." : "Brand memory used across your new projects."}</p>
                </div>
              </div>
              <div className="p-5">
                <BrandProfileForm locale={locale} />
              </div>
            </Card>

            <Card>
              <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
                <div>
                  <h2 className="text-[13px] font-medium">{dict.dashboard.usageCredits}</h2>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {interpolate(dict.dashboard.creditsOf, {
                      total: formatNumber(plan.monthlyCredits, locale),
                    })}
                  </p>
                </div>
                <Badge variant="outline" className="tabular-nums">
                  {formatNumber(profile.credits_balance, locale)} {dict.common.credit}
                </Badge>
              </div>
              {transactions.length === 0 ? (
                <p className="px-5 py-8 text-center text-[12px] text-muted">
                  {dict.dashboard.noTransactions}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-start text-[12px]">
                    <thead>
                      <tr className="border-b border-line text-[10px] uppercase tracking-[0.12em] text-muted">
                        <th className="px-5 py-2.5 text-start font-medium">
                          {dict.dashboard.usageCredits}
                        </th>
                        <th className="px-3 py-2.5 text-start font-medium">
                          {dict.common.today}
                        </th>
                        <th className="px-5 py-2.5 text-end font-medium">
                          {dict.common.credits}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {transactions.map((transaction) => {
                        const positive = transaction.amount > 0;
                        return (
                          <tr key={transaction.id}>
                            <td className="px-5 py-3">
                              <p className="font-medium">
                                {transaction.description ||
                                  transactionText(dict, transaction.transaction_type)}
                              </p>
                              <p className="mt-0.5 text-[10.5px] text-muted">
                                {dict.common.remaining}:{" "}
                                <span className="tabular-nums">{transaction.balance_after}</span>
                              </p>
                            </td>
                            <td className="px-3 py-3 text-muted">
                              {formatShortDate(transaction.created_at, locale)}
                            </td>
                            <td
                              className={`px-5 py-3 text-end font-medium tabular-nums ${
                                positive ? "text-success" : "text-ink"
                              }`}
                            >
                              {positive ? "+" : ""}
                              {formatNumber(transaction.amount, locale)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>

          <aside className="space-y-4" id="plan">
            <Card className="overflow-hidden">
              <div className="bg-ink px-5 py-5 text-canvas">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] uppercase tracking-[0.2em] text-canvas/45">
                    {dict.dashboard.currentPlan}
                  </p>
                  <CreditCard className="size-4 text-accent" aria-hidden="true" />
                </div>
                <p className="mt-2 text-xl font-light">{dict.plans[profile.plan]}</p>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="font-serif text-3xl italic">
                    {formatNumber(plan.priceSar, locale)}
                  </span>
                  <span className="text-[11px] text-canvas/50">{dict.common.sar}</span>
                  <span className="text-[11px] text-canvas/40">{dict.common.perMonth}</span>
                </div>
                <div className="mt-4 flex items-center gap-2 text-[11px] text-canvas/60">
                  <Coins className="size-3.5" aria-hidden="true" />
                  {formatNumber(profile.credits_balance, locale)} /{" "}
                  {formatNumber(plan.monthlyCredits, locale)} {dict.common.credit}
                </div>
              </div>
              <div className="p-5">
                <p className="text-[12px] leading-relaxed text-muted">
                  {dict.dashboard.planBody}
                </p>
                <div className="mt-3 flex items-center gap-1.5 rounded-lg bg-ink/[0.04] px-2.5 py-2 text-[11px] text-muted">
                  <ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />
                  {dict.dashboard.billingDisabled}
                </div>
              </div>
            </Card>

            <div className="space-y-2">
              {PLAN_ORDER.map((code) => {
                const configForPlan = PLAN_CONFIG[code];
                const current = code === profile.plan;
                const features = dict.landing.pricing.features[code];
                return (
                  <div
                    key={code}
                    className={`rounded-2xl border p-4 ${
                      current
                        ? "border-ink/25 bg-accent-soft/45"
                        : "border-line bg-surface"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[13px] font-medium">{dict.plans[code]}</p>
                      {current ? (
                        <Badge variant="accent" className="text-[9.5px]">
                          {dict.dashboard.currentPlan}
                        </Badge>
                      ) : (
                        <span className="text-[11px] tabular-nums text-muted">
                          {priceFor(code, dict)} {dict.common.sar}
                          {dict.common.perMonth}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-muted">
                      {formatNumber(configForPlan.maxProjects, locale)} {dict.common.projects}{" "}
                      · {formatNumber(configForPlan.monthlyCredits, locale)} {dict.common.credit}
                    </p>
                    {current ? (
                      <ul className="mt-3 space-y-1.5">
                        {features.slice(0, 3).map((feature) => (
                          <li
                            key={feature}
                            className="flex items-start gap-1.5 text-[11px] text-ink/70"
                          >
                            <Check className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                            {feature}
                          </li>
                        ))}
                      </ul>
                    ) : config.salesEmail ? (
                      <Button asChild size="sm" variant="outline" className="mt-3 w-full">
                        <a href={`mailto:${config.salesEmail}?subject=FORMA%20${code}%20plan`}>
                          {dict.dashboard.contactSales}
                        </a>
                      </Button>
                    ) : (
                      <p className="mt-3 text-[10.5px] text-muted">{dict.dashboard.contactSales}</p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="rounded-xl border border-line bg-surface px-3.5 py-3 text-[11px] leading-relaxed text-muted">
              {dict.landing.pricing.billingNote}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
