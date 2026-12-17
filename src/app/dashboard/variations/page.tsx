import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { VariationsView } from "@/components/dashboard/variations-view";
import { requireUser, ensureProfile } from "@/lib/supabase/auth";
import { getProject } from "@/lib/projects/repository";
import { getDictionary, getLocale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return { title: locale === "ar" ? "اتجاهات التصميم" : "Design variations" };
}

export default async function VariationsPage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string }>;
}) {
  const { supabase, user } = await requireUser();
  const profile = await ensureProfile({ supabase, user });
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const { ids } = await searchParams;
  const list = (ids ?? "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 3);
  if (list.length === 0) redirect("/dashboard/new");

  const projects = (await Promise.all(list.map((id) => getProject(supabase, id, user.id).catch(() => null))))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((p) => ({ id: p.id, name: p.name, status: p.status, isGenerating: p.is_generating }));

  return (
    <div className="min-h-dvh bg-canvas">
      <DashboardHeader dict={dict} locale={locale} profile={profile} />
      <main className="container-forma pb-16 pt-8 lg:pt-12">
        <VariationsView dict={dict} locale={locale} projects={projects} />
      </main>
    </div>
  );
}
