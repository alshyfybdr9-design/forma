"use client";

import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries/ar";
import { PROMPT_EVENT } from "@/lib/prompt";

const PREVIEWS = [
  "/templates/tavola.webp",
  "/templates/ristretto.webp",
  "/templates/badr.webp",
  "/templates/darak.webp",
  "/templates/vogue.webp",
  "/templates/nova.webp",
  "/templates/journal.webp",
  "/templates/pulse.webp",
] as const;

export function TemplateGrid({
  dict,
}: {
  dict: Dictionary;
}) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {dict.landing.templates.items.map((item, index) => (
        <button
          key={item.name}
          type="button"
          onClick={() => {
            window.dispatchEvent(
              new CustomEvent(PROMPT_EVENT, { detail: { prompt: item.prompt } }),
            );
            document
              .getElementById("build")
              ?.scrollIntoView({ behavior: "smooth", block: "center" });
          }}
          className="group flex flex-col overflow-hidden rounded-[24px] border border-line bg-white text-start shadow-[0_1px_2px_rgba(22,18,63,.04)] transition-all duration-300 hover:-translate-y-1.5 hover:border-[#cfc6ff] hover:shadow-[0_28px_55px_-30px_rgba(41,30,120,.35)]"
          aria-label={`${dict.landing.templates.use}: ${item.name}`}
        >
          <div className="relative overflow-hidden border-b border-line">
            <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface">
              <Image
                src={PREVIEWS[index] ?? PREVIEWS[0]}
                alt=""
                fill
                sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                className="object-cover object-top transition-transform duration-500 group-hover:scale-[1.02]"
              />
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 px-4 py-3.5">
            <div className="min-w-0">
              <p className="text-[10.5px] font-medium text-muted">{item.category}</p>
              <p className="mt-0.5 truncate text-sm font-medium tracking-tight">
                {item.name}
              </p>
              <p className="mt-1 text-[11px] text-muted/80">
                {dict.landing.templates.use}
              </p>
            </div>
            <span className="grid size-9 shrink-0 place-items-center rounded-full border border-line bg-white text-muted transition-all group-hover:-translate-y-0.5 group-hover:border-accent group-hover:bg-accent group-hover:text-white">
              <ArrowUpRight className="size-3.5 flip-x" aria-hidden="true" />
            </span>
          </div>
        </button>
      ))}
    </div>
  );
}
