import { load } from "cheerio";
import { posix } from "node:path";
import { AppError } from "@/lib/errors";
import type { SiteFileMap } from "../files/types";

export type PreviewPage = { path: string; label: string };

export type BuiltPage = {
  html: string;
  entry: string;
  pages: PreviewPage[];
};

const EXTERNAL_PATTERN = /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i;

function mimeFor(path: string): string {
  const extension = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
  switch (extension) {
    case "css":
      return "text/css";
    case "js":
    case "mjs":
      return "text/javascript";
    case "json":
      return "application/json";
    case "svg":
      return "image/svg+xml";
    case "html":
      return "text/html";
    case "txt":
      return "text/plain";
    case "xml":
      return "application/xml";
    case "webmanifest":
      return "application/manifest+json";
    default:
      return "application/octet-stream";
  }
}

/** Resolves a relative asset reference against the file that referenced it. */
export function resolveAssetPath(
  reference: string,
  fromPath: string,
  files: SiteFileMap,
): string | null {
  const clean = (reference.split("#")[0] ?? "").split("?")[0]?.trim() ?? "";
  if (!clean || EXTERNAL_PATTERN.test(clean)) return null;
  let decoded = clean;
  try {
    decoded = decodeURIComponent(clean);
  } catch {
    // Keep the raw value when it is not valid percent encoding.
  }
  const base = decoded.startsWith("/")
    ? decoded.slice(1)
    : posix.join(posix.dirname(fromPath), decoded);
  const normalized = posix.normalize(base);
  if (normalized.startsWith("../") || normalized === "..") return null;
  return normalized in files ? normalized : null;
}

function inlineCss(
  css: string,
  fromPath: string,
  files: SiteFileMap,
  depth = 0,
): string {
  let output = css;
  if (depth < 4) {
    output = output.replace(
      /@import\s+(?:url\(\s*)?["']([^"']+)["']\s*\)?\s*;/gi,
      (match, reference: string) => {
        const resolved = resolveAssetPath(reference, fromPath, files);
        if (!resolved || !resolved.endsWith(".css")) return match;
        return inlineCss(files[resolved] ?? "", resolved, files, depth + 1);
      },
    );
  }

  return output.replace(
    /url\(\s*(['"]?)([^'")]+)\1\s*\)/gi,
    (match, _quote: string, reference: string) => {
      if (EXTERNAL_PATTERN.test(reference)) return match;
      const resolved = resolveAssetPath(reference, fromPath, files);
      if (!resolved) return match;
      if (resolved.endsWith(".svg")) {
        return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(
          files[resolved] ?? "",
        )}")`;
      }
      return match;
    },
  );
}

function pageLabel(path: string): string {
  if (path === "index.html") return "Home";
  const name = path.split("/").pop()?.replace(/\.html?$/i, "") ?? path;
  return name
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export function listPages(files: SiteFileMap): PreviewPage[] {
  return Object.keys(files)
    .filter((path) => path.endsWith(".html"))
    .sort((a, b) => {
      if (a === "index.html") return -1;
      if (b === "index.html") return 1;
      return a.localeCompare(b);
    })
    .map((path) => ({ path, label: pageLabel(path) }));
}

function bridgeScript(): string {
  return `(() => {
  const send = (message) => {
    try { window.parent.postMessage({ source: "forma-preview", ...message }, "*"); } catch (_) {}
  };
  document.addEventListener("click", (event) => {
    const anchor = event.target instanceof Element ? event.target.closest("a[data-forma-page]") : null;
    if (!anchor) return;
    event.preventDefault();
    const path = anchor.getAttribute("data-forma-page");
    if (path) send({ type: "navigate", path });
  });
  document.addEventListener("submit", (event) => {
    const form = event.target instanceof HTMLFormElement ? event.target : null;
    if (!form || !form.hasAttribute("data-forma-form")) return;
    event.preventDefault();
    send({ type: "form", message: "Forms are a visual preview. Connect a form service before publishing." });
  });
})();`;
}

export type BuildPageOptions = {
  mode?: "preview" | "public";
  publicPrefix?: string;
};

/**
 * Builds a self-contained HTML document for preview or public hosting:
 * local stylesheets/scripts are inlined, assets are resolved, and navigation
 * is adapted to the current hosting mode.
 */
export function buildPageHtml(
  files: SiteFileMap,
  entry = "index.html",
  options: BuildPageOptions = {},
): BuiltPage {
  const mode = options.mode ?? "preview";
  const pages = listPages(files);
  const target =
    entry in files && entry.endsWith(".html")
      ? entry
      : "index.html" in files
        ? "index.html"
        : pages[0]?.path;

  if (!target) {
    throw new AppError("PREVIEW_EMPTY", "This project has no HTML pages yet.", 404);
  }

  const source = files[target];
  if (typeof source !== "string") {
    throw new AppError("PREVIEW_EMPTY", "This project has no HTML pages yet.", 404);
  }
  const $ = load(source, { xml: false });

  $("base").remove();
  $('meta[http-equiv="refresh" i]').remove();
  $('meta[http-equiv="Content-Security-Policy" i]').remove();

  if ($("meta[name='viewport']").length === 0) {
    $("head").prepend('<meta name="viewport" content="width=device-width, initial-scale=1" />');
  }
  if ($("meta[charset]").length === 0) {
    $("head").prepend('<meta charset="utf-8" />');
  }

  $('link[rel~="stylesheet" i]').each((_, element) => {
    const href = $(element).attr("href");
    if (!href) return;
    const resolved = resolveAssetPath(href, target, files);
    if (!resolved || !resolved.endsWith(".css")) return;
    const css = inlineCss(files[resolved] ?? "", resolved, files);
    $(element).replaceWith(
      $("<style>")
        .attr("data-forma-asset", resolved)
        .text(css),
    );
  });

  $("script[src]").each((_, element) => {
    const src = $(element).attr("src");
    if (!src) return;
    const resolved = resolveAssetPath(src, target, files);
    if (!resolved || !resolved.endsWith(".js")) return;
    const replacement = $("<script>")
      .attr("data-forma-asset", resolved)
      .text(files[resolved] ?? "");
    const type = $(element).attr("type");
    if (type) replacement.attr("type", type);
    $(element).replaceWith(replacement);
  });

  $("img[src], source[src], video[poster]").each((_, element) => {
    const node = $(element);
    const attribute = element.tagName === "video" ? "poster" : "src";
    const value = node.attr(attribute);
    if (!value) return;
    const resolved = resolveAssetPath(value, target, files);
    if (!resolved || !resolved.endsWith(".svg")) return;
    node.attr(
      attribute,
      `data:image/svg+xml;charset=utf-8,${encodeURIComponent(files[resolved] ?? "")}`,
    );
  });

  $("a[href]").each((_, element) => {
    const node = $(element);
    const href = node.attr("href");
    if (!href) return;

    if (href.startsWith("#")) return;
    if (/^javascript:/i.test(href)) {
      node.removeAttr("href");
      return;
    }

    const resolved = resolveAssetPath(href, target, files);
    if (resolved && resolved.endsWith(".html")) {
      if (mode === "preview") {
        node.attr("data-forma-page", resolved);
        node.attr("href", "#");
      } else {
        const prefix = (options.publicPrefix ?? "").replace(/\/+$/, "");
        node.attr(
          "href",
          resolved === "index.html" ? `${prefix}/` : `${prefix}/${resolved}`,
        );
      }
      node.removeAttr("target");
      return;
    }

    if (/^https?:/i.test(href)) {
      node.attr("target", "_blank");
      node.attr("rel", "noopener noreferrer");
    }
  });

  if (mode === "preview") {
    $("form").each((_, element) => {
      $(element).attr("data-forma-form", "");
      $(element).removeAttr("action");
    });
    const script = $("<script>").attr("data-forma-bridge", "").text(bridgeScript());
    $("body").append(script);
  }

  return { html: $.html(), entry: target, pages };
}

export function entryFromPath(path: string | undefined | null): string {
  if (!path) return "index.html";
  const decoded = decodeURIComponent(path).replace(/^\/+/, "");
  if (!decoded || decoded === "/") return "index.html";
  if (decoded.endsWith("/")) return `${decoded}index.html`;
  if (!decoded.includes(".")) return `${decoded}.html`;
  return decoded;
}

export function contentTypeFor(path: string): string {
  return mimeFor(path);
}
