import "server-only";

import dns from "node:dns/promises";
import net from "node:net";
import { AppError } from "@/lib/errors";

const MAX_REDIRECTS = 4;
const MAX_BYTES = 1_500_000;
const TIMEOUT_MS = 12_000;

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const a = parts[0]!;
  const b = parts[1]!;
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true; // multicast/reserved
  return false;
}

function isPrivateIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === "::1" || normalized === "::") return true;
  if (normalized.startsWith("fe80:")) return true; // link-local
  if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true; // ULA
  if (normalized.startsWith("::ffff:")) {
    const mapped = normalized.slice("::ffff:".length);
    if (net.isIP(mapped) === 4) return isPrivateIpv4(mapped);
  }
  return false;
}

export function isBlockedHostname(hostname: string): boolean {
  const h = hostname.toLowerCase().trim().replace(/\.$/, "");
  if (!h) return true;
  if (
    h === "localhost" ||
    h.endsWith(".localhost") ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    h.endsWith(".home.arpa") ||
    h === "metadata.google.internal"
  ) {
    return true;
  }
  const ipType = net.isIP(h);
  if (ipType === 4) return isPrivateIpv4(h);
  if (ipType === 6) return isPrivateIpv6(h);
  return false;
}

async function assertPublicHost(hostname: string): Promise<void> {
  if (isBlockedHostname(hostname)) {
    throw new AppError("INVALID_URL", "This URL is not allowed.", 400);
  }
  // Resolve DNS and block private targets (SSRF defense).
  let records: Array<{ address: string; family: number }> = [];
  try {
    records = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new AppError("INVALID_URL", "Could not resolve the website address.", 400);
  }
  if (records.length === 0) {
    throw new AppError("INVALID_URL", "Could not resolve the website address.", 400);
  }
  for (const record of records) {
    const ip = record.address;
    const type = net.isIP(ip);
    if (type === 4 && isPrivateIpv4(ip)) {
      throw new AppError("INVALID_URL", "This URL is not allowed.", 400);
    }
    if (type === 6 && isPrivateIpv6(ip)) {
      throw new AppError("INVALID_URL", "This URL is not allowed.", 400);
    }
    // Any non-IP result from resolver is unexpected; treat as blocked.
    if (type === 0) {
      throw new AppError("INVALID_URL", "This URL is not allowed.", 400);
    }
  }
}

export function normalizeExternalUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new AppError("INVALID_URL", "Enter a valid website URL.", 400);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new AppError("INVALID_URL", "Only http and https URLs are allowed.", 400);
  }
  url.username = "";
  url.password = "";
  if (!url.hostname) throw new AppError("INVALID_URL", "Enter a valid website URL.", 400);
  return url;
}

async function readLimited(response: Response): Promise<string> {
  const contentLength = Number(response.headers.get("content-length") ?? 0);
  if (contentLength > MAX_BYTES) {
    throw new AppError("URL_FETCH_FAILED", "The website is too large to analyze.", 400);
  }
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > MAX_BYTES) {
        void reader.cancel();
        throw new AppError("URL_FETCH_FAILED", "The website is too large to analyze.", 400);
      }
      chunks.push(value);
    }
  }
  return new TextDecoder().decode(Buffer.concat(chunks.map((c) => Buffer.from(c))));
}

export type FetchedPage = {
  url: string;
  status: number;
  contentType: string;
  html: string;
};

export async function fetchPublicPage(rawUrl: string): Promise<FetchedPage> {
  let url = normalizeExternalUrl(rawUrl);
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    await assertPublicHost(url.hostname);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetch(url.toString(), {
        signal: controller.signal,
        redirect: "manual",
        headers: {
          "User-Agent": "FORMA-RedesignBot/1.0 (+https://forma.app; website analysis)",
          Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
        },
      });
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError("URL_FETCH_FAILED", "Could not fetch the website.", 400);
    } finally {
      clearTimeout(timer);
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new AppError("URL_FETCH_FAILED", "The website redirect was invalid.", 400);
      url = normalizeExternalUrl(new URL(location, url).toString());
      continue;
    }

    if (!response.ok) {
      throw new AppError("URL_FETCH_FAILED", `The website returned status ${response.status}.`, 400);
    }
    const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
      throw new AppError("INVALID_URL", "The URL must point to an HTML website page.", 400);
    }
    const html = await readLimited(response);
    return { url: url.toString(), status: response.status, contentType, html };
  }
  throw new AppError("URL_FETCH_FAILED", "Too many redirects.", 400);
}
