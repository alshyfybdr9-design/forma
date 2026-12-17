import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/errors";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/types";

type Client = SupabaseClient<Database>;

function creditError(error: { message?: string; code?: string } | null): AppError {
  const message = error?.message ?? "";
  if (message.includes("INSUFFICIENT_CREDITS")) {
    return new AppError(
      "INSUFFICIENT_CREDITS",
      "You do not have enough credits for this operation.",
      402,
    );
  }
  if (message.includes("PROJECT_NOT_FOUND")) {
    return new AppError("PROJECT_NOT_FOUND", "The project was not found.", 404);
  }
  if (message.includes("PROFILE_NOT_FOUND")) {
    return new AppError(
      "PROFILE_UNAVAILABLE",
      "Your profile is not ready. Refresh the page and try again.",
      500,
    );
  }
  return new AppError("CREDITS_FAILED", "Could not update your credits.", 500);
}

export type CreditTransaction = { balance: number; transaction_id: string };

/** Atomically spends credits through the security-definer database function. */
export async function spendCredits(
  supabase: Client,
  input: {
    projectId: string | null;
    amount: number;
    description: string;
    metadata?: Record<string, unknown>;
  },
): Promise<CreditTransaction> {
  if (input.amount <= 0) {
    const { data } = await supabase
      .from("profiles")
      .select("credits_balance")
      .eq("id", (await supabase.auth.getUser()).data.user?.id ?? "")
      .maybeSingle();
    return {
      balance: typeof data?.credits_balance === "number" ? data.credits_balance : 0,
      transaction_id: "free",
    };
  }

  const { data, error } = await supabase.rpc("spend_credits", {
    p_project_id: input.projectId,
    p_amount: input.amount,
    p_type: "spend",
    p_description: input.description,
    p_metadata: (input.metadata ?? {}) as Database["public"]["Tables"]["usage_transactions"]["Row"]["metadata"],
  });

  if (error) throw creditError(error);
  const payload = data as unknown as CreditTransaction | null;
  if (!payload || typeof payload.balance !== "number") {
    throw new AppError("CREDITS_FAILED", "Could not update your credits.", 500);
  }
  return payload;
}

/**
 * Refunds credits with the service-role client. Refunds are best-effort: a
 * failed refund is logged for the operator but never masks the original error.
 */
export async function refundCredits(input: {
  userId: string;
  amount: number;
  description: string;
  projectId?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<boolean> {
  try {
    const admin = createSupabaseAdminClient();
    const { error } = await admin.rpc("admin_grant_credits", {
      p_user_id: input.userId,
      p_amount: input.amount,
      p_type: "refund",
      p_description: input.description,
      p_metadata: {
        ...(input.metadata ?? {}),
        ...(input.projectId ? { project_id: input.projectId } : {}),
      },
    });
    if (error) {
      console.error("[forma] credit refund failed", error.message);
      return false;
    }
    return true;
  } catch (error) {
    console.error("[forma] credit refund failed", error);
    return false;
  }
}
