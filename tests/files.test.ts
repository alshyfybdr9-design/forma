import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import {
  MAX_FILES,
  applyFileChanges,
  filesFromSnapshot,
  normalizeFilePath,
  validateSiteFiles,
} from "@/lib/files/validate";

function expectAppError(fn: () => unknown, code = "FILE_VALIDATION_FAILED") {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).code).toBe(code);
    return;
  }
  throw new Error("Expected an AppError to be thrown.");
}

describe("normalizeFilePath", () => {
  it("accepts nested, relative paths and strips ./ prefixes", () => {
    expect(normalizeFilePath("index.html")).toBe("index.html");
    expect(normalizeFilePath("./assets/css/site.css")).toBe("assets/css/site.css");
    expect(normalizeFilePath("pages/about-us.html")).toBe("pages/about-us.html");
  });

  it("rejects traversal, absolute, Windows, and hidden paths", () => {
    for (const path of [
      "../index.html",
      "assets/../../index.html",
      "/index.html",
      "C:/site/index.html",
      "assets\\site.css",
      ".env",
      "assets/.hidden.html",
      "assets//site.css",
    ]) {
      expectAppError(() => normalizeFilePath(path));
    }
  });

  it("rejects unsupported extensions and empty paths", () => {
    expectAppError(() => normalizeFilePath(""));
    expectAppError(() => normalizeFilePath("notes.exe"));
    expectAppError(() => normalizeFilePath("README"));
    expectAppError(() => normalizeFilePath("image.png"));
  });

  it("rejects overlong paths", () => {
    expectAppError(() => normalizeFilePath(`${"a".repeat(120)}.html`));
  });
});

describe("validateSiteFiles", () => {
  const index = { path: "index.html", content: "<h1>Hello</h1>" };

  it("requires index.html by default", () => {
    expectAppError(() => validateSiteFiles([{ path: "about.html", content: "hi" }]));
    expect(validateSiteFiles([{ path: "about.html", content: "hi" }], {
      requireIndex: false,
    }).files).toHaveLength(1);
  });

  it("requires at least one file and enforces the file limit", () => {
    expectAppError(() => validateSiteFiles([]));
    const files = Array.from({ length: MAX_FILES + 1 }, (_, index) => ({
      path: `page-${index}.html`,
      content: "x",
    }));
    expectAppError(() => validateSiteFiles(files));
  });

  it("keeps later duplicate paths and reports total size", () => {
    const result = validateSiteFiles([
      index,
      { path: "style.css", content: "body{}" },
      { path: "style.css", content: "body{color:red}" },
    ]);
    expect(result.files).toEqual([
      { path: "index.html", content: "<h1>Hello</h1>" },
      { path: "style.css", content: "body{color:red}" },
    ]);
    expect(result.totalBytes).toBe(
      Buffer.byteLength("<h1>Hello</h1>") + Buffer.byteLength("body{color:red}"),
    );
  });

  it("rejects binary content and oversized files", () => {
    expectAppError(() =>
      validateSiteFiles([{ path: "index.html", content: "a\0b" }]),
    );
    expectAppError(() =>
      validateSiteFiles([{ path: "index.html", content: "x".repeat(512 * 1024 + 1) }]),
    );
  });
});

describe("applyFileChanges", () => {
  const existing = {
    "index.html": "<h1>Old</h1>",
    "about.html": "<h1>About</h1>",
    "style.css": "body{}",
  };

  it("merges upserts and deletes, returning only real changes", () => {
    const result = applyFileChanges(existing, {
      upserts: [
        { path: "index.html", content: "<h1>New</h1>" },
        { path: "style.css", content: "body{}" },
        { path: "script.js", content: "console.log(1)" },
      ],
      deletes: ["about.html"],
      summary: "Refresh the homepage",
    });

    expect(result.map).toEqual({
      "index.html": "<h1>New</h1>",
      "style.css": "body{}",
      "script.js": "console.log(1)",
    });
    expect(result.upserts).toEqual([
      { path: "index.html", content: "<h1>New</h1>" },
      { path: "script.js", content: "console.log(1)" },
    ]);
    expect(result.deletes).toEqual(["about.html"]);
    expect(result.changed).toBe(3);
  });

  it("rejects edits that change nothing", () => {
    expectAppError(() =>
      applyFileChanges(existing, {
        upserts: [{ path: "style.css", content: "body{}" }],
        deletes: [],
        summary: "Nothing",
      }),
    );
  });

  it("never allows index.html to disappear", () => {
    expectAppError(() =>
      applyFileChanges(existing, {
        upserts: [{ path: "style.css", content: "body{color:red}" }],
        deletes: ["index.html"],
        summary: "Oops",
      }),
    );
  });

  it("validates every path in the edit payload", () => {
    expectAppError(() =>
      applyFileChanges(existing, {
        upserts: [{ path: "../evil.html", content: "x" }],
        deletes: [],
        summary: "Traversal",
      }),
    );
  });

  it("deduplicates delete paths", () => {
    const result = applyFileChanges(existing, {
      upserts: [{ path: "index.html", content: "<h1>New</h1>" }],
      deletes: ["about.html", "about.html"],
      summary: "Remove about",
    });
    expect(result.deletes).toEqual(["about.html"]);
  });
});

describe("filesFromSnapshot", () => {
  it("parses a stored snapshot", () => {
    const result = filesFromSnapshot({
      files: [
        { path: "index.html", content: "<h1>Hi</h1>" },
        { path: "style.css", content: "body{}" },
      ],
    });
    expect(Object.keys(result.map)).toEqual(["index.html", "style.css"]);
  });

  it("rejects unreadable snapshots", () => {
    expectAppError(() => filesFromSnapshot(null));
    expectAppError(() => filesFromSnapshot({ files: "nope" }));
    expectAppError(() => filesFromSnapshot({ files: [{ path: "index.html" }] }));
  });
});
