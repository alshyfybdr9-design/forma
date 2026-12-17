import "server-only";
import { createClient } from "@supabase/supabase-js";
import { requireSupabaseAdmin } from "@/lib/env";
import type { Database } from "./types";

/**
 * Service-role client. Bypasses RLS: only use it in server-only code for
 * public reads of published snapshots and for privileged credit refunds.
 */
export function createSupabaseAdminClient() {
  const config = requireSupabaseAdmin();
  return createClient<Database>(config.url, config.serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
