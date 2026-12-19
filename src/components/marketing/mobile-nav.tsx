"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/brand/logo";

type NavLink = { href: string; label: string };

export function MobileNav({
  links,
  loginLabel,
  startLabel,
  authed,
  dashboardLabel,
}: {
  links: NavLink[];
  loginLabel: string;
  startLabel: string;
  authed: boolean;
  dashboardLabel: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open menu"
        aria-expanded={open}
        className="grid size-10 place-items-center rounded-xl border border-line-strong bg-white text-ink transition-colors hover:bg-accent-soft/50"
      >
        <Menu className="size-5" />
      </button>
      {open ? (
        <div className="fixed inset-0 z-[90]">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-ink/35 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />
          <div className="absolute inset-y-0 end-0 flex w-[min(20rem,86vw)] flex-col border-s border-line bg-white p-6 shadow-2xl motion-safe:animate-[slide-in_0.25s_ease]">
            <div className="flex items-center justify-between">
              <Logo />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="grid size-9 place-items-center rounded-lg text-muted hover:bg-accent-soft hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </div>
            <nav className="mt-10 flex flex-col gap-1" aria-label="Mobile">
              {links.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="rounded-xl px-3 py-3 text-lg font-semibold tracking-tight text-ink transition-colors hover:bg-accent-soft/60"
                >
                  {link.label}
                </a>
              ))}
            </nav>
            <div className="mt-auto flex flex-col gap-2 border-t border-line pt-6">
              <Link
                href={authed ? "/dashboard" : "/login"}
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-accent-soft/50"
              >
                {authed ? dashboardLabel : loginLabel}
              </Link>
              <Link
                href={authed ? "/#build" : "/signup"}
                onClick={() => setOpen(false)}
                className="grid h-11 place-items-center rounded-full bg-accent text-sm font-semibold text-white shadow-[0_10px_24px_-12px_rgba(91,75,255,.85)]"
              >
                {startLabel}
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
