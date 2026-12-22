import { json } from "@/lib/api";
import { getAuthContext } from "@/lib/supabase/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const context = await getAuthContext();
  return json({
    authenticated: Boolean(context),
    user: context
      ? {
          id: context.user.id,
          email: context.user.email ?? null,
          full_name:
            typeof context.user.user_metadata?.full_name === "string"
              ? context.user.user_metadata.full_name
              : null,
        }
      : null,
  });
}
