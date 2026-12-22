import { landingHtml } from "@/generated/proto-html";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return new Response(landingHtml, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
