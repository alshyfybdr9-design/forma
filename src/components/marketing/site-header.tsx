import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { LanguageToggle } from "@/components/i18n/language-toggle";
import { MobileNav } from "@/components/marketing/mobile-nav";
import type { Dictionary } from "@/lib/i18n/dictionaries/ar";
import type { Locale } from "@/lib/i18n/config";

export function SiteHeader({
  dict,
  locale,
  authed,
}: {
  dict: Dictionary;
  locale: Locale;
  authed: boolean;
}) {
  const links = [
    { href: "#how", label: dict.nav.how },
    { href: "#templates", label: dict.nav.templates },
    { href: "#pricing", label: dict.nav.pricing },
    { href: "#faq", label: dict.nav.faq },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-line/80 bg-white/85 backdrop-blur-xl">
      <div className="container-forma flex h-[72px] items-center justify-between gap-6">
        <div className="flex items-center gap-8">
          <Link href="/" aria-label="FORMA">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="rounded-full px-3.5 py-2 text-[14px] font-medium text-ink-soft/85 transition-colors hover:bg-accent-soft hover:text-[#4332e0]"
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-1.5">
          <LanguageToggle locale={locale} />
          <Link
            href={authed ? "/dashboard" : "/login"}
            className="hidden h-10 items-center rounded-full px-4 text-[14px] font-medium text-ink transition-colors hover:bg-accent-soft/60 sm:inline-flex"
          >
            {authed ? (locale === "ar" ? "مشاريعي" : "My Projects") : dict.nav.login}
          </Link>
          <Link
            href={authed ? "/#build" : "/signup"}
            className="hidden h-10 items-center gap-1.5 rounded-full bg-accent px-5 text-[14px] font-semibold text-white shadow-[0_10px_24px_-12px_rgba(91,75,255,.85)] transition-all hover:-translate-y-[1px] hover:bg-accent-strong sm:inline-flex"
          >
            {dict.nav.start}
            <ArrowUpRight className="size-3.5 flip-x" aria-hidden="true" />
          </Link>
          <MobileNav
            links={links}
            loginLabel={dict.nav.login}
            startLabel={dict.nav.start}
            dashboardLabel={locale === "ar" ? "مشاريعي" : "My Projects"}
            authed={authed}
          />
        </div>
      </div>
    </header>
  );
}
