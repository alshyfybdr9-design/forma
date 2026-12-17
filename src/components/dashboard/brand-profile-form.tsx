"use client";

import { useEffect, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Locale } from "@/lib/i18n/config";

type Brand = {
  business_name?: string | null;
  business_description?: string | null;
  tone_of_voice?: string | null;
  brand_colors?: string[] | null;
  typography?: string[] | null;
  logo_url?: string | null;
  design_style?: string | null;
  preferred_layouts?: string[] | null;
  image_style?: string | null;
  language_preferences?: string | null;
  approved_decisions?: string[] | null;
};

const copy = {
  ar: {
    title: "هوية العلامة",
    body: "احفظ هوية علامتك ليستخدمها FORMA تلقائيًا في المواقع الجديدة (يمكنك تجاوزها لكل مشروع).",
    businessName: "اسم النشاط",
    businessDescription: "وصف النشاط",
    tone: "نبرة الصوت",
    colors: "ألوان العلامة (مفصولة بفواصل)",
    typography: "الخطوط المفضلة (مفصولة بفواصل)",
    logo: "رابط الشعار (اختياري)",
    style: "أسلوب التصميم",
    layouts: "أقسام/تخطيطات مفضلة",
    imageStyle: "أسلوب الصور",
    language: "تفضيل اللغة",
    decisions: "قرارات تصميم معتمدة",
    save: "حفظ الهوية",
    saving: "جارٍ الحفظ...",
    saved: "تم حفظ الهوية",
    loadError: "تعذر تحميل هوية العلامة.",
  },
  en: {
    title: "Brand profile",
    body: "Save your brand identity so FORMA can reuse it in new projects (you can override per project).",
    businessName: "Business name",
    businessDescription: "Business description",
    tone: "Tone of voice",
    colors: "Brand colors (comma separated)",
    typography: "Typography preferences (comma separated)",
    logo: "Logo URL (optional)",
    style: "Design style",
    layouts: "Preferred layouts/sections",
    imageStyle: "Image style",
    language: "Language preference",
    decisions: "Approved design decisions",
    save: "Save brand profile",
    saving: "Saving...",
    saved: "Brand profile saved",
    loadError: "Could not load brand profile.",
  },
} as const;

function join(v?: string[] | null) { return (v ?? []).join(", "); }
function split(v: string) { return v.split(",").map((s) => s.trim()).filter(Boolean); }

export function BrandProfileForm({ locale }: { locale: Locale }) {
  const t = copy[locale];
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    businessName: "", businessDescription: "", toneOfVoice: "", brandColors: "", typography: "",
    logoUrl: "", designStyle: "", preferredLayouts: "", imageStyle: "", languagePreferences: "", approvedDecisions: "",
  });

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/brand", { cache: "no-store" });
        const data = (await res.json()) as { brand?: Brand | null };
        const b = data.brand;
        if (b) {
          setForm({
            businessName: b.business_name ?? "",
            businessDescription: b.business_description ?? "",
            toneOfVoice: b.tone_of_voice ?? "",
            brandColors: join(b.brand_colors),
            typography: join(b.typography),
            logoUrl: b.logo_url ?? "",
            designStyle: b.design_style ?? "",
            preferredLayouts: join(b.preferred_layouts),
            imageStyle: b.image_style ?? "",
            languagePreferences: b.language_preferences ?? "",
            approvedDecisions: join(b.approved_decisions),
          });
        }
      } catch {
        setMsg(t.loadError);
      } finally {
        setLoading(false);
      }
    })();
  }, [t.loadError]);

  function set<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/brand", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: form.businessName,
          businessDescription: form.businessDescription,
          toneOfVoice: form.toneOfVoice,
          brandColors: split(form.brandColors),
          typography: split(form.typography),
          logoUrl: form.logoUrl,
          designStyle: form.designStyle,
          preferredLayouts: split(form.preferredLayouts),
          imageStyle: form.imageStyle,
          languagePreferences: form.languagePreferences,
          approvedDecisions: split(form.approvedDecisions),
        }),
      });
      if (!res.ok) throw new Error("save failed");
      setMsg(t.saved);
    } catch {
      setMsg(t.loadError);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="text-[12px] text-muted">...</p>;

  return (
    <form onSubmit={save} className="space-y-4">
      <p className="text-[12px] leading-relaxed text-muted">{t.body}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.businessName}><Input value={form.businessName} onChange={(e) => set("businessName", e.target.value)} /></Field>
        <Field label={t.language}><Input value={form.languagePreferences} onChange={(e) => set("languagePreferences", e.target.value)} placeholder="Arabic / English / Both" /></Field>
      </div>
      <Field label={t.businessDescription}><Textarea value={form.businessDescription} onChange={(e) => set("businessDescription", e.target.value)} rows={3} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.tone}><Input value={form.toneOfVoice} onChange={(e) => set("toneOfVoice", e.target.value)} placeholder="Premium, warm, confident" /></Field>
        <Field label={t.style}><Input value={form.designStyle} onChange={(e) => set("designStyle", e.target.value)} placeholder="Minimal luxury / editorial / bold" /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.colors}><Input value={form.brandColors} onChange={(e) => set("brandColors", e.target.value)} placeholder="#0f172a, #c8a96a" /></Field>
        <Field label={t.typography}><Input value={form.typography} onChange={(e) => set("typography", e.target.value)} placeholder="IBM Plex Sans Arabic, Inter" /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.logo}><Input value={form.logoUrl} onChange={(e) => set("logoUrl", e.target.value)} placeholder="https://..." dir="ltr" /></Field>
        <Field label={t.imageStyle}><Input value={form.imageStyle} onChange={(e) => set("imageStyle", e.target.value)} placeholder="Natural light, clean, editorial" /></Field>
      </div>
      <Field label={t.layouts}><Input value={form.preferredLayouts} onChange={(e) => set("preferredLayouts", e.target.value)} placeholder="Hero, services, gallery, testimonials, contact" /></Field>
      <Field label={t.decisions}><Textarea value={form.approvedDecisions} onChange={(e) => set("approvedDecisions", e.target.value)} rows={2} placeholder="Use dark hero, keep CTA above fold" /></Field>
      <div className="flex items-center gap-3">
        <Button type="submit" variant="accent" disabled={saving}>
          {saving ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
          {saving ? t.saving : t.save}
        </Button>
        {msg ? <p className="text-[12px] text-muted">{msg}</p> : null}
      </div>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
