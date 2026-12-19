"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Dictionary } from "@/lib/i18n/dictionaries/ar";

export function PlanCta({
  planCode,
  dict,
  salesEmail,
}: {
  planCode: "free" | "pro" | "business";
  dict: Dictionary;
  salesEmail: string | null;
}) {
  const [open, setOpen] = useState(false);

  if (planCode === "free") {
    return (
      <Button asChild variant="outline" className="w-full">
        <Link href="/signup">
          {dict.landing.pricing.ctaFree}
          <ArrowUpRight className="flip-x" aria-hidden="true" />
        </Link>
      </Button>
    );
  }

  return (
    <>
      <Button
        variant={planCode === "pro" ? "default" : "outline"}
        className="w-full"
        onClick={() => setOpen(true)}
      >
        {dict.landing.pricing.ctaContact}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dict.dashboard.planTitle}</DialogTitle>
            <DialogDescription>{dict.dashboard.planBody}</DialogDescription>
          </DialogHeader>
          <div className="mt-5 rounded-xl border border-line bg-surface p-4">
            <p className="text-[11px] uppercase tracking-[0.14em] text-muted">
              {dict.dashboard.billingDisabled}
            </p>
            <p className="mt-1.5 text-sm">
              {dict.plans[planCode]} ·{" "}
              {planCode === "pro"
                ? dict.plans.proPrice
                : dict.plans.businessPrice}{" "}
              {dict.common.sar}
              {dict.common.perMonth}
            </p>
          </div>
          <DialogFooter>
            {salesEmail ? (
              <Button asChild variant="accent">
                <a
                  href={`mailto:${salesEmail}?subject=FORMA%20${encodeURIComponent(
                    dict.plans[planCode],
                  )}`}
                >
                  <Mail aria-hidden="true" />
                  {dict.dashboard.contactSales}
                </a>
              </Button>
            ) : (
              <Button variant="outline" onClick={() => setOpen(false)}>
                {dict.common.close}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
