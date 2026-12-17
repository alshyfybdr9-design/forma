import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getConfigurationStatus, type ConfigurationStatus } from "@/lib/env";

export type DatabaseStatus = "ready" | "error" | "unchecked";

export type SetupStatus = {
  configuration: ConfigurationStatus;
  database: DatabaseStatus;
  checkedAt: string;
};

/**
 * Non-secret readiness report. It only checks that the plans table is readable,
 * which proves the connection and migration exist without exposing any data.
 */
export async function getSetupStatus(): Promise<SetupStatus> {
  const configuration = getConfigurationStatus();
  const checkedAt = new Date().toISOString();

  if (!configuration.supabaseUrl || !configuration.supabaseAnonKey) {
    return { configuration, database: "unchecked", checkedAt };
  }

  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return { configuration, database: "unchecked", checkedAt };
    }
    const { error } = await supabase.from("plans").select("code").limit(1);
    return {
      configuration,
      database: error ? "error" : "ready",
      checkedAt,
    };
  } catch {
    return { configuration, database: "error", checkedAt };
  }
}
