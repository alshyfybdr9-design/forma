import { requireApiUser } from "@/lib/supabase/auth";
import { apiError, json, readJsonBody } from "@/lib/api";
import { getBrandProfile, upsertBrandProfile } from "@/lib/brand/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { supabase, user } = await requireApiUser();
    const profile = await getBrandProfile(supabase, user.id);
    return json({ brand: profile });
  } catch (error) {
    return apiError(error);
  }
}

export async function PUT(request: Request) {
  try {
    const { supabase, user } = await requireApiUser();
    const body = await readJsonBody(request);
    const strArr = (v: unknown) =>
      Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : undefined;
    const profile = await upsertBrandProfile(supabase, user.id, {
      businessName: typeof body.businessName === "string" ? body.businessName : undefined,
      businessDescription: typeof body.businessDescription === "string" ? body.businessDescription : undefined,
      toneOfVoice: typeof body.toneOfVoice === "string" ? body.toneOfVoice : undefined,
      brandColors: strArr(body.brandColors),
      typography: strArr(body.typography),
      logoUrl: typeof body.logoUrl === "string" ? body.logoUrl : undefined,
      designStyle: typeof body.designStyle === "string" ? body.designStyle : undefined,
      preferredLayouts: strArr(body.preferredLayouts),
      imageStyle: typeof body.imageStyle === "string" ? body.imageStyle : undefined,
      languagePreferences: typeof body.languagePreferences === "string" ? body.languagePreferences : undefined,
      approvedDecisions: strArr(body.approvedDecisions),
    });
    return json({ brand: profile, ok: true });
  } catch (error) {
    return apiError(error);
  }
}
