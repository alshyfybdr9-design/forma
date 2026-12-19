import Link from "next/link";
import { ArrowUpRight, Check, Plus } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { PlanCta } from "@/components/marketing/plan-cta";
import { LanguageToggle } from "@/components/i18n/language-toggle";
import type { Dictionary } from "@/lib/i18n/dictionaries/ar";
import type { Locale } from "@/lib/i18n/config";
import { PLAN_ORDER } from "@/lib/plans";
import { cn } from "@/lib/utils";

export function PricingSection({
  dict,
  salesEmail,
}: {
  dict: Dictionary;
  salesEmail: string | null;
}) {
  return (
    <section id="pricing" className="scroll-mt-24 border-t border-line py-20 md:py-28">
      <div className="container-forma">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="max-w-xl">
            <p className="eyebrow">{dict.landing.pricing.eyebrow}</p>
            <h2 className="mt-4 text-[clamp(2rem,4vw,3.2rem)] font-[family-name:var(--font-alexandria)] font-extrabold leading-[1.2] tracking-[-0.03em] text-ink">
              {dict.landing.pricing.title}
            </h2>
          </div>
          <p className="max-w-sm text-[13.5px] leading-relaxed text-muted md:text-end">
            {dict.landing.pricing.subtitle}
          </p>
        </div>

        <div className="mt-12 grid gap-4 lg:grid-cols-3">
          {PLAN_ORDER.map((code) => {
            const highlighted = code === "pro";
            const name = dict.plans[code];
            const price =
              code === "free"
                ? dict.plans.freePrice
                : code === "pro"
                  ? dict.plans.proPrice
                  : dict.plans.businessPrice;
            const features = dict.landing.pricing.features[code];
            return (
              <div
                key={code}
                className={cn(
                  "relative flex flex-col rounded-2xl border p-6 md:p-7",
                  highlighted
                    ? "border-[#2d227c] bg-[linear-gradient(155deg,#241c6a,#16123f_70%)] text-white shadow-[0_34px_64px_-30px_rgba(34,26,99,.65)]"
                    : "border-line bg-surface",
                )}
              >
                {highlighted ? (
                  <span className="absolute -top-3 start-6 rounded-full bg-accent px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#16123f]">
                    {dict.landing.pricing.popular}
                  </span>
                ) : null}
                <div className="flex items-baseline justify-between">
                  <h3
                    className={cn(
                      "text-base font-medium",
                      highlighted ? "text-white" : "text-ink",
                    )}
                  >
                    {name}
                  </h3>
                  <span
                    className={cn(
                      "text-[10px] uppercase tracking-[0.14em]",
                      highlighted ? "text-white/45" : "text-muted/70",
                    )}
                  >
                    {code === "free"
                      ? dict.common.free
                      : dict.landing.pricing.eyebrow}
                  </span>
                </div>
                <div className="mt-6 flex items-end gap-1.5">
                  <span className="text-[2.6rem] font-light leading-none tracking-[-0.04em] tabular-nums">
                    {price}
                  </span>
                  <span
                    className={cn(
                      "pb-1 text-[12px]",
                      highlighted ? "text-white/55" : "text-muted",
                    )}
                  >
                    {dict.common.sar}
                    {code === "free" ? "" : dict.common.perMonth}
                  </span>
                </div>
                <div
                  className={cn(
                    "my-6 h-px w-full",
                    highlighted ? "bg-white/15" : "bg-line",
                  )}
                />
                <ul className="space-y-3">
                  {features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <span
                        className={cn(
                          "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full",
                          highlighted ? "bg-[#FFD447] text-[#16123f]" : "bg-[#ece9ff] text-[#4332e0]",
                        )}
                      >
                        <Check className="size-2.5" strokeWidth={3} aria-hidden="true" />
                      </span>
                      <span
                        className={cn(
                          "text-[13px] leading-relaxed",
                          highlighted ? "text-white/80" : "text-ink/75",
                        )}
                      >
                        {feature}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-8 pt-1">
                  <PlanCta planCode={code} dict={dict} salesEmail={salesEmail} />
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-6 text-center text-[11.5px] text-muted">
          {dict.landing.pricing.billingNote}
        </p>
      </div>
    </section>
  );
}

export function FaqSection({ dict }: { dict: Dictionary }) {
  return (
    <section id="faq" className="scroll-mt-24 border-t border-line py-20 md:py-28">
      <div className="container-forma grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <p className="eyebrow">{dict.landing.faq.eyebrow}</p>
          <h2 className="mt-4 max-w-sm text-[clamp(2rem,4vw,3.2rem)] font-[family-name:var(--font-alexandria)] font-extrabold leading-[1.2] tracking-[-0.03em] text-ink">
            {dict.landing.faq.title}
          </h2>
        </div>
        <div className="divide-y divide-line border-y border-line">
          {dict.landing.faq.items.map((item, index) => (
            <details key={item.q} className="group py-5" open={index === 0}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-start">
                <span className="text-[15px] font-medium tracking-tight">{item.q}</span>
                <span className="grid size-7 shrink-0 place-items-center rounded-full border border-line text-muted transition-transform duration-300 group-open:rotate-45">
                  <Plus className="size-3.5" aria-hidden="true" />
                </span>
              </summary>
              <p className="mt-3 max-w-2xl pe-10 text-[13.5px] leading-[1.8] text-muted">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function SiteFooter({ dict, locale }: { dict: Dictionary; locale: Locale }) {
  return (
    <footer className="border-t border-line bg-surface/60">
      <div className="container-forma py-14">
        <div className="grid gap-10 md:grid-cols-[1.4fr_0.6fr_0.6fr]">
          <div>
            <Logo />
            <p className="mt-5 max-w-xs text-[13px] leading-relaxed text-muted">
              {dict.landing.footer.tagline}
            </p>
            <div className="mt-6">
              <LanguageToggle locale={locale} />
            </div>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted">
              {dict.landing.footer.product}
            </p>
            <ul className="mt-4 space-y-2.5 text-[13px]">
              <li>
                <a href="#how" className="text-ink/75 transition-colors hover:text-ink">
                  {dict.landing.footer.links.how}
                </a>
              </li>
              <li>
                <a
                  href="#templates"
                  className="text-ink/75 transition-colors hover:text-ink"
                >
                  {dict.landing.footer.links.templates}
                </a>
              </li>
              <li>
                <a
                  href="#pricing"
                  className="text-ink/75 transition-colors hover:text-ink"
                >
                  {dict.landing.footer.links.pricing}
                </a>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted">
              {dict.landing.footer.company}
            </p>
            <ul className="mt-4 space-y-2.5 text-[13px]">
              <li>
                <Link href="/login" className="text-ink/75 transition-colors hover:text-ink">
                  {dict.landing.footer.links.login}
                </Link>
              </li>
              <li>
                <Link href="/signup" className="text-ink/75 transition-colors hover:text-ink">
                  {dict.landing.footer.links.signup}
                </Link>
              </li>
              <li>
                <Link href="/setup" className="text-ink/75 transition-colors hover:text-ink">
                  {dict.landing.footer.links.dashboard}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11px] text-muted">
            © {new Date().getFullYear()} FORMA. {dict.landing.footer.rights}
          </p>
          <a
            href="#build"
            className="inline-flex items-center gap-1.5 text-[11px] text-muted transition-colors hover:text-ink"
          >
            {dict.landing.footer.built}
            <ArrowUpRight className="size-3 flip-x" aria-hidden="true" />
          </a>
        </div>
      </div>
      <div
        aria-hidden="true"
        className="container-forma overflow-hidden pb-2 text-center"
      >
        <span className="block select-none text-[clamp(4rem,17vw,15rem)] font-medium uppercase leading-[0.72] tracking-[-0.055em] text-ink/[0.045]">
          Forma
        </span>
      </div>
    </footer>
  );
}
