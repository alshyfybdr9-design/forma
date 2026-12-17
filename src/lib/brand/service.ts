import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { BrandProfileRow, Database } from "@/lib/supabase/types";

type Client = SupabaseClient<Database>;

export type BrandProfileInput = {
  businessName?: string;
  businessDescription?: string;
  toneOfVoice?: string;
  brandColors?: string[];
  typography?: string[];
  logoUrl?: string;
  designStyle?: string;
  preferredLayouts?: string[];
  imageStyle?: string;
  languagePreferences?: string;
  approvedDecisions?: string[];
};

function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  if (!v) return null;
  return v.slice(0, max);
}

function cleanList(value: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.trim())
    .filter(Boolean)
    .slice(0, maxItems)
    .map((v) => v.slice(0, maxLen));
}

export function normalizeBrandInput(input: BrandProfileInput) {
  return {
    business_name: cleanText(input.businessName, 120),
    business_description: cleanText(input.businessDescription, 1200),
    tone_of_voice: cleanText(input.toneOfVoice, 240),
    brand_colors: cleanList(input.brandColors, 12, 40),
    typography: cleanList(input.typography, 8, 60),
    logo_url: cleanText(input.logoUrl, 500),
    design_style: cleanText(input.designStyle, 240),
    preferred_layouts: cleanList(input.preferredLayouts, 12, 60),
    image_style: cleanText(input.imageStyle, 240),
    language_preferences: cleanText(input.languagePreferences, 120),
    approved_decisions: cleanList(input.approvedDecisions, 12, 200),
  };
}

export async function getBrandProfile(
  supabase: Client,
  userId: string,
): Promise<BrandProfileRow | null> {
  const { data, error } = await supabase
    .from("brand_profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    // Table may not exist yet in environments that haven't run migration 0002.
    console.warn("[forma] brand profile unavailable", error.message);
    return null;
  }
  return data;
}

export async function upsertBrandProfile(
  supabase: Client,
  userId: string,
  input: BrandProfileInput,
): Promise<BrandProfileRow | null> {
  const payload = { user_id: userId, ...normalizeBrandInput(input), updated_at: new Date().toISOString() };
  const { data, error } = await supabase
    .from("brand_profiles")
    .upsert(payload, { onConflict: "user_id" })
    .select("*")
    .single();
  if (error) {
    console.warn("[forma] brand profile save failed", error.message);
    return null;
  }
  return data;
}

export function brandProfileToPrompt(profile: BrandProfileRow | null): string | null {
  if (!profile) return null;
  const lines: string[] = [];
  if (profile.business_name) lines.push(`Business name: ${profile.business_name}`);
  if (profile.business_description) lines.push(`Business description: ${profile.business_description}`);
  if (profile.tone_of_voice) lines.push(`Tone of voice: ${profile.tone_of_voice}`);
  if (profile.brand_colors?.length) lines.push(`Brand colors: ${profile.brand_colors.join(", ")}`);
  if (profile.typography?.length) lines.push(`Typography preferences: ${profile.typography.join(", ")}`);
  if (profile.logo_url) lines.push(`Logo URL (reference only): ${profile.logo_url}`);
  if (profile.design_style) lines.push(`Design style: ${profile.design_style}`);
  if (profile.preferred_layouts?.length) lines.push(`Preferred layouts/sections: ${profile.preferred_layouts.join(", ")}`);
  if (profile.image_style) lines.push(`Image style: ${profile.image_style}`);
  if (profile.language_preferences) lines.push(`Language preferences: ${profile.language_preferences}`);
  if (profile.approved_decisions?.length) lines.push(`Previously approved decisions: ${profile.approved_decisions.join(" | ")}`);
  if (lines.length === 0) return null;
  return [
    "Saved brand profile (apply when relevant; user can override):",
    ...lines.map((l) => `- ${l}`),
  ].join("\n");
}
