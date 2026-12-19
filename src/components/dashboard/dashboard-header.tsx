"use client";

import Link from "next/link";
import {
  ChevronDown,
  CreditCard,
  LayoutGrid,
  LogOut,
  Plus,
  Settings,
  Sparkles,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { LanguageToggle } from "@/components/i18n/language-toggle";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOutAction } from "@/lib/auth/actions";
import { formatNumber, initials } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n/dictionaries/ar";
import type { Locale } from "@/lib/i18n/config";
import type { ProfileRow } from "@/lib/supabase/types";

export function DashboardHeader({
  dict,
  locale,
  profile,
}: {
  dict: Dictionary;
  locale: Locale;
  profile: ProfileRow;
}) {
  const name = profile.full_name?.trim() || profile.email.split("@")[0] || "FORMA";
  const planLabel = dict.plans[profile.plan];

  return (
    <header className="sticky top-0 z-40 shrink-0 border-b border-line/80 bg-white/88 backdrop-blur-xl">
      <div className="container-forma flex h-[72px] items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link href="/dashboard" aria-label="FORMA">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Dashboard">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[13px] font-medium text-muted transition-colors hover:bg-accent-soft/60 hover:text-[#4332e0]"
            >
              <LayoutGrid className="size-3.5" aria-hidden="true" />
              {dict.dashboard.projectsTitle}
            </Link>
            <Link
              href="/dashboard/new"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[13px] font-medium text-muted transition-colors hover:bg-accent-soft/60 hover:text-[#4332e0]"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              {dict.dashboard.newWebsite}
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-1.5">
          <Link
            href="/dashboard/settings"
            className="hidden items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-[12px] text-ink shadow-[0_1px_2px_rgba(22,18,63,.04)] transition-colors hover:border-line-strong sm:inline-flex"
            title={dict.dashboard.creditsRemaining}
          >
            <span className="size-1.5 rounded-full bg-[#12b47e]" aria-hidden="true" />
            <span className="font-medium tabular-nums">
              {formatNumber(profile.credits_balance, locale)}
            </span>
            <span className="text-muted">{dict.common.credit}</span>
          </Link>

          <LanguageToggle locale={locale} compact />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex items-center gap-2 rounded-full border border-transparent p-0.5 transition-colors hover:border-line-strong"
                aria-label={dict.common.account}
              >
                <span className="grid size-9 place-items-center rounded-full bg-accent text-[11px] font-semibold tracking-wide text-white shadow-[0_8px_18px_-10px_rgba(91,75,255,.9)]">
                  {initials(profile.full_name, profile.email)}
                </span>
                <ChevronDown className="hidden size-3.5 text-muted sm:block" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuLabel className="pb-1">
                <span className="block truncate text-[13px] font-medium text-ink">{name}</span>
                <span className="mt-0.5 block truncate text-[11px] font-normal text-muted">
                  {profile.email}
                </span>
              </DropdownMenuLabel>
              <div className="mx-2.5 mb-2 flex items-center justify-between rounded-lg bg-ink/[0.04] px-2.5 py-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-muted">
                  <Sparkles className="size-3" aria-hidden="true" />
                  {planLabel}
                </span>
                <span className="font-medium tabular-nums text-ink">
                  {formatNumber(profile.credits_balance, locale)} {dict.common.credit}
                </span>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/dashboard">
                  <LayoutGrid className="size-3.5" aria-hidden="true" />
                  {dict.dashboard.projectsTitle}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/dashboard/settings">
                  <Settings className="size-3.5" aria-hidden="true" />
                  {dict.common.settings}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/dashboard/settings#plan">
                  <CreditCard className="size-3.5" aria-hidden="true" />
                  {dict.dashboard.managePlan}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="danger"
                onSelect={(event) => {
                  event.preventDefault();
                  void signOutAction();
                }}
              >
                <LogOut className="size-3.5" aria-hidden="true" />
                {dict.common.logout}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}

export function HeaderCreditButton({ dict }: { dict: Dictionary }) {
  return (
    <Button asChild size="sm" variant="accent">
      <Link href="/dashboard/new">
        <Plus aria-hidden="true" />
        {dict.dashboard.newWebsite}
      </Link>
    </Button>
  );
}
