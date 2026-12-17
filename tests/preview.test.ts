import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import {
  buildPageHtml,
  contentTypeFor,
  entryFromPath,
  listPages,
  resolveAssetPath,
} from "@/lib/preview/build";
import type { SiteFileMap } from "@/lib/files/types";

const files: SiteFileMap = {
  "index.html": `<!doctype html>
<html>
  <head>
    <base href="/" />
    <meta http-equiv="refresh" content="3" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'" />
    <link rel="stylesheet" href="styles/main.css" />
    <link rel="stylesheet" href="https://cdn.example.com/remote.css" />
    <script src="app.js"></script>
  </head>
  <body>
    <a href="about.html">About</a>
    <a href="/about.html#team">Team</a>
    <a href="https://example.com" target="_self">External</a>
    <a href="javascript:alert(1)">Bad</a>
    <img src="logo.svg" />
    <form action="/subscribe"><input name="email" /></form>
  </body>
</html>`,
  "about.html": "<h1>About us</h1>",
  "styles/main.css": '@import "extra.css";\nbody { background: url("../logo.svg"); }\n.ext { background: url(https://cdn.example.com/x.png); }',
  "styles/extra.css": "h1 { color: red; }",
  "app.js": 'console.log("hello");',
  "logo.svg": '<svg xmlns="http://www.w3.org/2000/svg"><circle r="4" /></svg>',
};

describe("resolveAssetPath", () => {
  it("resolves relative and root paths", () => {
    expect(resolveAssetPath("styles/main.css", "index.html", files)).toBe(
      "styles/main.css",
    );
    expect(resolveAssetPath("/styles/main.css", "pages/about.html", files)).toBe(
      "styles/main.css",
    );
    expect(resolveAssetPath("../app.js", "pages/about.html", files)).toBe("app.js");
  });

  it("ignores query strings, fragments, and external references", () => {
    expect(resolveAssetPath("app.js?v=2", "index.html", files)).toBe("app.js");
    expect(resolveAssetPath("about.html#team", "index.html", files)).toBe("about.html");
    expect(resolveAssetPath("https://example.com/app.js", "index.html", files)).toBeNull();
    expect(resolveAssetPath("//cdn.example.com/app.js", "index.html", files)).toBeNull();
    expect(resolveAssetPath("data:text/plain,hi", "index.html", files)).toBeNull();
    expect(resolveAssetPath("#anchor", "index.html", files)).toBeNull();
  });

  it("refuses traversal and missing files", () => {
    expect(resolveAssetPath("../../secret.txt", "pages/about.html", files)).toBeNull();
    expect(resolveAssetPath("missing.css", "index.html", files)).toBeNull();
  });
});

describe("buildPageHtml (preview)", () => {
  const result = buildPageHtml(files, "index.html");

  it("inlines stylesheets and scripts", () => {
    expect(result.html).toContain('data-forma-asset="styles/main.css"');
    expect(result.html).toContain("h1 { color: red; }");
    expect(result.html).not.toContain('href="styles/main.css"');
    expect(result.html).toContain('data-forma-asset="app.js"');
    expect(result.html).toContain('console.log("hello")');
    expect(result.html).not.toContain('src="app.js"');
  });

  it("keeps external stylesheets untouched", () => {
    expect(result.html).toContain("https://cdn.example.com/remote.css");
  });

  it("removes unsafe head elements and injects baseline metadata", () => {
    expect(result.html).not.toContain("<base");
    expect(result.html).not.toContain('http-equiv="refresh"');
    expect(result.html).not.toContain("Content-Security-Policy");
    expect(result.html).toContain('name="viewport"');
    expect(result.html).toContain('charset="utf-8"');
  });

  it("inlines SVG images and resolves CSS assets", () => {
    expect(result.html).toContain("data:image/svg+xml;charset=utf-8,");
    expect(result.html).not.toContain('src="logo.svg"');
  });

  it("turns page links into preview navigation messages", () => {
    expect(result.html).toContain('data-forma-page="about.html"');
    expect(result.html).toContain('href="#"');
    expect(result.html).toContain('data-forma-page="about.html"');
  });

  it("hardens external and javascript links", () => {
    expect(result.html).toContain('href="https://example.com"');
    expect(result.html).toContain('target="_blank"');
    expect(result.html).toContain('rel="noopener noreferrer"');
    expect(result.html).not.toContain("javascript:alert");
  });

  it("disables forms and adds the bridge in preview mode", () => {
    expect(result.html).toContain("data-forma-form");
    expect(result.html).not.toContain('action="/subscribe"');
    expect(result.html).toContain("data-forma-bridge");
    expect(result.html).toContain("forma-preview");
  });

  it("returns the entry and page list", () => {
    expect(result.entry).toBe("index.html");
    expect(result.pages).toEqual([
      { path: "index.html", label: "Home" },
      { path: "about.html", label: "About" },
    ]);
  });
});

describe("buildPageHtml (public)", () => {
  const result = buildPageHtml(files, "about.html", {
    mode: "public",
    publicPrefix: "/s/my-site",
  });

  it("rewrites internal links to public URLs", () => {
    expect(result.html).not.toContain("data-forma-page");
    expect(result.html).not.toContain("data-forma-bridge");
    expect(result.html).not.toContain("data-forma-form");
  });

  it("keeps forms as generated outside the preview shell", () => {
    const index = buildPageHtml(files, "index.html", {
      mode: "public",
      publicPrefix: "/s/my-site/",
    });
    expect(index.html).toContain('action="/subscribe"');
    expect(index.html).toContain('href="/s/my-site/about.html"');
  });
});

describe("buildPageHtml fallbacks", () => {
  it("falls back to index.html for an unknown entry", () => {
    expect(buildPageHtml(files, "nope.html").entry).toBe("index.html");
  });

  it("falls back to the first HTML page when index.html is missing", () => {
    const result = buildPageHtml(
      { "about.html": "<h1>About</h1>" },
      "missing.html",
      { mode: "preview" },
    );
    expect(result.entry).toBe("about.html");
  });

  it("throws PREVIEW_EMPTY when there are no HTML pages", () => {
    expect(() => buildPageHtml({ "style.css": "body{}" })).toThrow(AppError);
    try {
      buildPageHtml({ "style.css": "body{}" });
    } catch (error) {
      expect((error as AppError).code).toBe("PREVIEW_EMPTY");
    }
  });
});

describe("listPages", () => {
  it("sorts index first and humanizes labels", () => {
    expect(
      listPages({
        "z-last.html": "",
        "index.html": "",
        "about-us.html": "",
        "blog/post.html": "",
      }),
    ).toEqual([
      { path: "index.html", label: "Home" },
      { path: "about-us.html", label: "About Us" },
      { path: "blog/post.html", label: "Post" },
      { path: "z-last.html", label: "Z Last" },
    ]);
  });
});

describe("entryFromPath", () => {
  it("normalizes public paths to file entries", () => {
    expect(entryFromPath(null)).toBe("index.html");
    expect(entryFromPath("")).toBe("index.html");
    expect(entryFromPath("/")).toBe("index.html");
    expect(entryFromPath("/about")).toBe("about.html");
    expect(entryFromPath("blog/")).toBe("blog/index.html");
    expect(entryFromPath("/styles/site.css")).toBe("styles/site.css");
  });
});

describe("contentTypeFor", () => {
  it("maps supported extensions", () => {
    expect(contentTypeFor("index.html")).toBe("text/html");
    expect(contentTypeFor("styles/site.css")).toBe("text/css");
    expect(contentTypeFor("app.js")).toBe("text/javascript");
    expect(contentTypeFor("data.json")).toBe("application/json");
    expect(contentTypeFor("logo.svg")).toBe("image/svg+xml");
    expect(contentTypeFor("unknown.bin")).toBe("application/octet-stream");
  });
});
