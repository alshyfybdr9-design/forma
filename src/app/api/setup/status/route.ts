import { json } from "@/lib/api";
import { getSetupStatus } from "@/lib/setup/status";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const status = await getSetupStatus();
  return json(status);
}
