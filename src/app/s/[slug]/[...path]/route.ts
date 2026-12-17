import { servePublishedSite } from "@/lib/publish/respond";
import { apiError } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string; path: string[] }> },
) {
  try {
    const { slug, path } = await params;
    return await servePublishedSite(slug, path);
  } catch (error) {
    return apiError(error);
  }
}
