import "server-only";

import type { extractSiteSignals } from "./extract";

type SiteSignals = ReturnType<typeof extractSiteSignals>;

export type RedesignReport = {
  url: string;
  title: string;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  improvements: string[];
  direction: string[];
  seo: string[];
};

export function buildRedesignReport(site: SiteSignals): RedesignReport {
  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const improvements: string[] = [];
  const seo: string[] = [];

  if (site.title) strengths.push("The page has a clear title that can be refined for stronger positioning.");
  else weaknesses.push("The page is missing a clear title signal.");

  if (site.description) strengths.push("A meta description exists, which helps search previews.");
  else {
    weaknesses.push("The meta description is missing or weak.");
    seo.push("Add a specific meta description that explains the offer in one sentence.");
  }

  if (site.hasH1) strengths.push("A primary H1 heading was detected.");
  else {
    weaknesses.push("No clear H1 heading was detected.");
    improvements.push("Establish a single strong H1 that states the value proposition immediately.");
  }

  if (site.hasViewport) strengths.push("A viewport meta tag is present.");
  else {
    weaknesses.push("The viewport meta tag is missing, which harms mobile responsiveness.");
    improvements.push("Add responsive viewport settings and rebuild spacing with mobile-first layout rules.");
  }

  if (site.navLinks.length > 0) strengths.push(`Navigation was detected (${site.navLinks.length} visible links).`);
  else {
    weaknesses.push("Navigation is unclear or hard to detect.");
    improvements.push("Create a simple, predictable navigation with clear section labels.");
  }

  if (site.ctas.length > 0) strengths.push(`Call-to-action elements were detected (${site.ctas.slice(0, 3).join(", ")}).`);
  else {
    weaknesses.push("Calls to action are weak or missing.");
    improvements.push("Add one primary CTA above the fold and repeat it at key decision points.");
  }

  if (site.headings.length >= 4) strengths.push("The page has multiple heading signals that reveal content structure.");
  else {
    weaknesses.push("Content hierarchy is thin or difficult to scan.");
    improvements.push("Break content into clear sections with descriptive headings and short supporting copy.");
  }

  if (site.images.length > 0) strengths.push("Images/media cues were detected and can be used as visual direction.");
  else improvements.push("Use purposeful visuals or CSS/SVG art to create a stronger first impression.");

  if (site.colors.length > 0) strengths.push(`The existing palette gives a starting reference (${site.colors.slice(0, 4).join(", ")}).`);
  else improvements.push("Define a restrained color system with clear contrast and one accent color.");

  if (site.fonts.length > 0) strengths.push(`Typography cues were detected (${site.fonts.slice(0, 3).join(", ")}).`);
  else improvements.push("Choose a distinctive heading font and a readable body font with consistent scale.");

  seo.push(site.hasH1 ? "Keep one H1 and use H2/H3 sections for scanability." : "Use one H1 and semantic section headings for SEO structure.");
  seo.push("Use descriptive image alt text, clean section order, and fast static assets.");
  seo.push("Make the primary action visible and keep content readable on mobile.");

  improvements.push("Improve mobile spacing, tap targets, and section rhythm for small screens.");
  improvements.push("Reduce visual noise and make the main offer understandable in the first 5 seconds.");
  improvements.push("Use clearer content hierarchy: hero, proof/value, details, CTA, footer.");

  const summary = site.title
    ? `FORMA analyzed “${site.title}” and prepared a redesign direction focused on clarity, trust, and conversion.`
    : "FORMA analyzed the website and prepared a redesign direction focused on clarity, trust, and conversion.";

  const direction = [
    "Keep the business intent, but rebuild the layout with a clearer hero and stronger visual hierarchy.",
    "Use a calmer premium palette, confident typography, and more deliberate spacing.",
    "Make the primary CTA obvious, simplify navigation, and structure content into scannable sections.",
    "Preserve the core message while rewriting copy to be more specific and conversion-focused.",
    "Deliver a fully responsive, fast static redesign without copying protected assets from the source site.",
  ];

  return {
    url: site.url,
    title: site.title,
    summary,
    strengths: strengths.slice(0, 6),
    weaknesses: weaknesses.slice(0, 6),
    improvements: Array.from(new Set(improvements)).slice(0, 8),
    direction,
    seo: Array.from(new Set(seo)).slice(0, 5),
  };
}

export function reportToMarkdown(report: RedesignReport): string {
  const section = (label: string, items: string[]) =>
    `## ${label}\n${items.map((i) => `- ${i}`).join("\n")}`;
  return [
    `# Website Redesign Analysis`,
    `Source: ${report.url}`,
    report.title ? `Detected title: ${report.title}` : "",
    "",
    report.summary,
    "",
    section("Strengths", report.strengths),
    "",
    section("Weaknesses", report.weaknesses),
    "",
    section("Improvements", report.improvements),
    "",
    section("Proposed Design Direction", report.direction),
    "",
    section("SEO / UX Notes", report.seo),
  ]
    .filter(Boolean)
    .join("\n");
}
