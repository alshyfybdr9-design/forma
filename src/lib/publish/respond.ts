import { AppError } from "@/lib/errors";
import { buildPageHtml, contentTypeFor, entryFromPath } from "@/lib/preview/build";
import { readPublishedSite } from "./service";

const PUBLIC_CSP = [
  "sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals",
  "default-src 'none'",
  "img-src data: https:",
  "style-src 'unsafe-inline' https:",
  "script-src 'unsafe-inline' https:",
  "font-src data: https:",
  "connect-src https:",
  "media-src data: https:",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'self'",
].join("; ");

const SECURITY_HEADERS: Record<string, string> = {
  "Content-Security-Policy": PUBLIC_CSP,
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Cache-Control": "no-store",
};

function errorPage(title: string, message: string): Response {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex" />
<title>${title} — FORMA</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center;
    background: #f5f1e8; color: #17170f;
    font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
  main { max-width: 28rem; padding: 2rem; text-align: center; }
  .mark { display: inline-flex; width: 2.5rem; height: 2.5rem; align-items: center;
    justify-content: center; border-radius: 999px; background: #eef9ce;
    font-size: .7rem; letter-spacing: .18em; }
  h1 { margin: 1.25rem 0 0; font-size: 1.6rem; font-weight: 500; letter-spacing: -.03em; }
  p { margin: .75rem 0 0; color: #706d62; font-size: .9rem; line-height: 1.7; }
  a { display: inline-block; margin-top: 1.75rem; color: #17170f; font-size: .8rem;
    text-decoration: underline; text-underline-offset: 4px; }
</style>
</head>
<body>
  <main>
    <span class="mark">FORMA</span>
    <h1>${title}</h1>
    <p>${message}</p>
    <a href="/">Built with FORMA</a>
  </main>
</body>
</html>`;
  return new Response(html, {
    status: 404,
    headers: { ...SECURITY_HEADERS, "Content-Type": "text/html; charset=utf-8" },
  });
}

function normalizeSegments(segments: string[]): string[] {
  const decoded: string[] = [];
  for (const segment of segments) {
    let value: string;
    try {
      value = decodeURIComponent(segment);
    } catch {
      throw new AppError("INVALID_INPUT", "Invalid path.", 400);
    }
    if (
      !value ||
      value === "." ||
      value === ".." ||
      value.includes("..") ||
      value.includes("\\") ||
      value.includes("\0")
    ) {
      throw new AppError("INVALID_INPUT", "Invalid path.", 400);
    }
    decoded.push(value);
  }
  return decoded;
}

export async function servePublishedSite(
  slug: string,
  segments: string[],
): Promise<Response> {
  let path: string[];
  try {
    path = normalizeSegments(segments);
  } catch {
    return errorPage("Page not found", "This address is not valid.");
  }

  let site;
  try {
    site = await readPublishedSite(slug);
  } catch (error) {
    if (error instanceof AppError) {
      return errorPage("Hosting unavailable", "This website could not be loaded right now.");
    }
    throw error;
  }
  if (!site) {
    return errorPage(
      "This site is not published",
      "The link may be wrong, or the owner has unpublished this website.",
    );
  }

  const rawPath = path.join("/");
  let target = entryFromPath(rawPath);
  if (!(target in site.files) && !target.includes(".")) {
    target = `${target}/index.html`;
  }
  const content = site.files[target];
  if (typeof content !== "string") {
    return errorPage("Page not found", "This page does not exist on this website.");
  }

  if (!target.endsWith(".html")) {
    return new Response(content, {
      headers: {
        "Content-Type": contentTypeFor(target),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      },
    });
  }

  let html: string;
  try {
    html = buildPageHtml(site.files, target, {
      mode: "public",
      publicPrefix: `/s/${encodeURIComponent(slug)}`,
    }).html;
  } catch {
    return errorPage("Page not found", "This page could not be rendered.");
  }

  return new Response(html, {
    headers: { ...SECURITY_HEADERS, "Content-Type": "text/html; charset=utf-8" },
  });
}
