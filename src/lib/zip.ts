import JSZip from "jszip";
import type { SiteFileMap } from "@/lib/files/types";

export async function createSiteZip(
  files: SiteFileMap,
  siteName: string,
): Promise<Uint8Array> {
  const zip = new JSZip();
  for (const [path, content] of Object.entries(files)) {
    zip.file(path, content);
  }
  zip.file(
    "FORMA-README.txt",
    [
      `${siteName}`,
      "",
      "Exported from FORMA — a static HTML, CSS, and JavaScript website.",
      "",
      "Open index.html in a browser to view the site, or upload this folder",
      "to any static host (Netlify, Cloudflare Pages, Vercel, S3, and so on).",
      "",
      `Exported: ${new Date().toISOString()}`,
    ].join("\n"),
  );
  return zip.generateAsync({
    type: "uint8array",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });
}
