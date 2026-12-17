import { requireApiUser } from "@/lib/supabase/auth";
import { apiError, json, readJsonBody } from "@/lib/api";
import { AppError } from "@/lib/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request: Request) {
  try {
    const { supabase, user } = await requireApiUser();
    const body = await readJsonBody(request);
    const raw = body.full_name;
    if (typeof raw !== "string") {
      throw new AppError("INVALID_INPUT", "Enter your name.", 400);
    }
    const fullName = raw.trim();
    if (fullName.length < 1 || fullName.length > 120) {
      throw new AppError("INVALID_INPUT", "Names must be 1 to 120 characters.", 400);
    }

    const { data, error } = await supabase
      .from("profiles")
      .update({ full_name: fullName })
      .eq("id", user.id)
      .select("*")
      .single();
    if (error || !data) {
      throw new AppError("PROFILE_UNAVAILABLE", "Could not save your profile.", 500);
    }
    return json({ profile: data });
  } catch (error) {
    return apiError(error);
  }
}
