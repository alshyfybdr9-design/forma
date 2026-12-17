import "server-only";

import type { RedesignReport } from "./report";

export function buildRedesignPrompt(input: {
  url: string;
  brief: string;
  report: RedesignReport;
  notes?: string;
}): string {
  const notes = input.notes?.trim();
  return [
    "Redesign this existing website into a completely new, original, premium static website.",
    `Source website (reference only): ${input.url}`,
    "",
    "Important constraints:",
    "- Use the source only as a reference for business intent, structure, and content direction.",
    "- Do NOT copy protected assets, copyrighted text, logos, trademarks, or proprietary images from the source.",
    "- Create an original redesign with improved layout, typography, color system, UX, responsiveness, accessibility, and SEO structure.",
    "- If images are needed, use stable Unsplash images or original CSS/SVG art. Do not hotlink source-site proprietary assets.",
    "- Keep the site static (HTML/CSS/vanilla JS), fast, and mobile-responsive.",
    "- The result must feel like a real upgraded product, not a clone.",
    "",
    "Redesign goals:",
    "- Preserve the core offer and audience.",
    "- Improve hero clarity, navigation, content hierarchy, CTAs, trust, and mobile experience.",
    "- Fix weaknesses found in the analysis.",
    "",
    notes ? `User notes: ${notes}` : "",
    "",
    "Website analysis brief:",
    input.brief,
    "",
    "After building, the summary should briefly mention the main improvements made.",
  ]
    .filter(Boolean)
    .join("\n");
}
