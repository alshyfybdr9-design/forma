import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { createSiteZip } from "@/lib/zip";

describe("createSiteZip", () => {
  it("packages every project file plus an export readme", async () => {
    const bytes = await createSiteZip(
      {
        "index.html": "<!doctype html><h1>Hi</h1>",
        "styles/site.css": "body { color: red; }",
        "app.js": "console.log('ok');",
      },
      "My Studio",
    );

    expect(bytes).toBeInstanceOf(Uint8Array);
    const archive = await JSZip.loadAsync(bytes);
    const names = Object.keys(archive.files)
      .filter((name) => !archive.files[name]?.dir)
      .sort();
    expect(names).toEqual(["FORMA-README.txt", "app.js", "index.html", "styles/site.css"]);

    await expect(archive.file("index.html")!.async("string")).resolves.toContain(
      "<h1>Hi</h1>",
    );
    await expect(archive.file("styles/site.css")!.async("string")).resolves.toContain(
      "color: red",
    );

    const readme = await archive.file("FORMA-README.txt")!.async("string");
    expect(readme).toContain("My Studio");
    expect(readme).toContain("Exported from FORMA");
    expect(readme).toContain("index.html");
  });

  it("produces a valid zip for an empty file map", async () => {
    const bytes = await createSiteZip({}, "Empty");
    const archive = await JSZip.loadAsync(bytes);
    expect(
      Object.keys(archive.files).filter((name) => !archive.files[name]?.dir),
    ).toEqual(["FORMA-README.txt"]);
  });
});
