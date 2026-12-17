import "server-only";

type ExtractedSite = {
  url: string;
  title: string;
  description: string;
  lang: string;
  headings: string[];
  navLinks: string[];
  sections: string[];
  ctas: string[];
  images: string[];
  colors: string[];
  fonts: string[];
  hasViewport: boolean;
  hasH1: boolean;
  bodyTextSample: string;
};

function stripTags(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function matchAll(html: string, re: RegExp, limit: number): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(re)) {
    const value = (m[1] ?? m[0] ?? "").replace(/\s+/g, " ").trim();
    if (value && !out.includes(value)) out.push(value);
    if (out.length >= limit) break;
  }
  return out;
}

function attr(tag: string, name: string): string {
  const m = tag.match(new RegExp(`${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return (m?.[1] ?? m?.[2] ?? m?.[3] ?? "").trim();
}

export function extractSiteSignals(url: string, html: string): ExtractedSite {
  const title =
    matchAll(html, /<title[^>]*>([\s\S]*?)<\/title>/gi, 1)[0] ??
    matchAll(html, /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["'][^>]*>/gi, 1)[0] ??
    "";
  const description =
    matchAll(html, /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["'][^>]*>/gi, 1)[0] ??
    matchAll(html, /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["'][^>]*>/gi, 1)[0] ??
    "";
  const lang = (html.match(/<html[^>]+lang=["']([^"']+)["']/i)?.[1] ?? "").trim();
  const headings = [
    ...matchAll(html, /<h1[^>]*>([\s\S]*?)<\/h1>/gi, 6).map(stripTags),
    ...matchAll(html, /<h2[^>]*>([\s\S]*?)<\/h2>/gi, 8).map(stripTags),
    ...matchAll(html, /<h3[^>]*>([\s\S]*?)<\/h3>/gi, 6).map(stripTags),
  ].filter(Boolean).slice(0, 18);

  const navBlock = html.match(/<nav\b[\s\S]*?<\/nav>/i)?.[0] ?? html.match(/<header\b[\s\S]*?<\/header>/i)?.[0] ?? "";
  const navLinks = matchAll(navBlock, /<a\b[^>]*>([\s\S]*?)<\/a>/gi, 12).map(stripTags).filter(Boolean);

  const sectionIds = matchAll(html, /<(?:section|main|footer|header)\b[^>]*(?:id|aria-label)=["']([^"']+)["'][^>]*>/gi, 12);
  const sections = sectionIds.length > 0 ? sectionIds : matchAll(html, /<h2[^>]*>([\s\S]*?)<\/h2>/gi, 8).map(stripTags);

  const ctas = matchAll(html, /<(?:button|a)\b[^>]*>([\s\S]*?)<\/(?:button|a)>/gi, 30)
    .map(stripTags)
    .filter((t) => t.length >= 2 && t.length <= 40)
    .filter((t) => /book|contact|get|start|buy|shop|order|call|learn|sign|subscribe|demo|try|احجز|تواصل|ابدأ|اشتر|اطلب|سجل|اكتشف|تسوق/i.test(t))
    .slice(0, 10);

  const images = matchAll(html, /<img\b[^>]*>/gi, 20)
    .map((tag) => attr(tag, "alt") || attr(tag, "src"))
    .filter(Boolean)
    .slice(0, 12);

  const colors = Array.from(new Set((html.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []).map((c) => c.toLowerCase()))).slice(0, 12);
  const fontFamilies = matchAll(html, /font-family\s*:\s*([^;"'}\n]+)/gi, 10);
  const googleFonts = matchAll(html, /fonts\.googleapis\.com\/css2?\?[^"']*family=([^"'&]+)/gi, 10)
    .map((f) => decodeURIComponent(f).replace(/\+/g, " ").split(":")[0] ?? f);
  const fonts = Array.from(new Set([...googleFonts, ...fontFamilies])).slice(0, 10);

  const hasViewport = /name=["']viewport["']/i.test(html);
  const hasH1 = /<h1\b/i.test(html);

  const bodyTextSample = stripTags(html).slice(0, 6000);

  return {
    url,
    title: stripTags(title).slice(0, 160),
    description: stripTags(description).slice(0, 300),
    lang,
    headings,
    navLinks,
    sections,
    ctas,
    images,
    colors,
    fonts,
    hasViewport,
    hasH1,
    bodyTextSample,
  };
}

export function buildRedesignBrief(site: ExtractedSite): string {
  return [
    `Source URL: ${site.url}`,
    `Title: ${site.title || "(missing)"}`,
    `Meta description: ${site.description || "(missing)"}`,
    `Language: ${site.lang || "(unknown)"}`,
    `Has viewport meta: ${site.hasViewport ? "yes" : "no"}`,
    `Has H1: ${site.hasH1 ? "yes" : "no"}`,
    `Headings: ${site.headings.join(" | ") || "(none found)"}`,
    `Navigation links: ${site.navLinks.join(" | ") || "(none found)"}`,
    `Sections: ${site.sections.join(" | ") || "(none found)"}`,
    `CTAs/buttons: ${site.ctas.join(" | ") || "(none found)"}`,
    `Image alts/src hints: ${site.images.join(" | ") || "(none found)"}`,
    `Detected colors: ${site.colors.join(", ") || "(none found)"}`,
    `Detected fonts: ${site.fonts.join(", ") || "(none found)"}`,
    `Visible text sample (truncated):`,
    site.bodyTextSample || "(none)",
  ].join("\n");
}
