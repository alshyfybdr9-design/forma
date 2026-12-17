import "server-only";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "./server";
import { createSupabaseAdminClient } from "./admin";
import { PLAN_CONFIG } from "@/lib/plans";
import type { Database, ProfileRow } from "./types";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/errors";

export type AuthContext = {
  supabase: SupabaseClient<Database>;
  user: User;
};

/** Returns null when unauthenticated or Supabase is not configured. */
export async function getAuthContext(): Promise<AuthContext | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;
  return { supabase, user };
}

/** Page helper: redirects unauthenticated visitors to the login screen. */
export async function requireUser(): Promise<AuthContext> {
  const context = await getAuthContext();
  if (!context) redirect("/login");
  return context;
}

/** API helper: throws a typed 401 instead of redirecting. */
export async function requireApiUser(): Promise<AuthContext> {
  const context = await getAuthContext();
  if (!context) {
    throw new AppError("UNAUTHENTICATED", "Sign in to continue.", 401);
  }
  return context;
}

/**
 * Makes sure the profile row exists (auth trigger handles new users; this is
 * a resilience fallback for accounts created before the migration).
 */
export async function ensureProfile(context: AuthContext): Promise<ProfileRow> {
  const { supabase, user } = context;
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    throw new AppError("PROFILE_UNAVAILABLE", "Could not load your profile.", 500);
  }

  if (profile) {
    // Lazily renew the monthly credit window and return the fresh row.
    const { data: renewed } = await supabase.rpc("ensure_credit_period");
    if (renewed) return renewed as unknown as ProfileRow;
    return profile;
  }

  // Resilience for accounts created before the trigger existed. Creating the
  // row requires elevated privileges; never grant users insert access to
  // profile columns.
  try {
    const admin = createSupabaseAdminClient();
    const fullName =
      (typeof user.user_metadata?.full_name === "string" &&
        user.user_metadata.full_name.trim()) ||
      null;
    const { data: created, error: createError } = await admin
      .from("profiles")
      .insert({
        id: user.id,
        email: user.email ?? "",
        full_name: fullName,
        plan: "free",
        credits_balance: PLAN_CONFIG.free.monthlyCredits,
      })
      .select("*")
      .single();
    if (!createError && created) return created;
  } catch (fallbackError) {
    console.error("[forma] profile fallback failed", fallbackError);
  }

  throw new AppError(
    "PROFILE_UNAVAILABLE",
    "Your profile is not ready. Run the database migration or contact support.",
    500,
  );
}
