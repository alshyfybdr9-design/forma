import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/errors";
import type { Database } from "@/lib/supabase/types";

type Client = SupabaseClient<Database>;

/**
 * Fixed-window rate limit stored in Postgres. The limits table has no client
 * policies; only this security-definer function is callable.
 */
export async function enforceRateLimit(
  supabase: Client,
  input: { key: string; limit: number; windowSeconds: number },
): Promise<void> {
  const { data, error } = await supabase.rpc("check_rate_limit", {
    p_key: input.key,
    p_limit: input.limit,
    p_window_seconds: input.windowSeconds,
  });

  if (error) {
    // Rate limiting is defense-in-depth. Credits remain enforced atomically,
    // so a transient limiter error should not take the whole product down.
    console.error("[forma] rate limit check failed", error.message);
    return;
  }
  if (data !== true) {
    throw new AppError(
      "RATE_LIMITED",
      "Too many requests in a short time. Wait a moment and try again.",
      429,
    );
  }
}

export const RATE_LIMITS = {
  createProject: { limit: 10, windowSeconds: 60 * 10 },
  chat: { limit: 20, windowSeconds: 60 * 5 },
  publish: { limit: 20, windowSeconds: 60 * 10 },
  redesignAnalyze: { limit: 8, windowSeconds: 60 * 30 },
  redesignGenerate: { limit: 6, windowSeconds: 60 * 30 },
  voice: { limit: 15, windowSeconds: 60 * 10 },
} as const;
