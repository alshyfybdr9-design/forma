import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StartFlow } from "@/components/onboarding/start-flow";
import { getAuthContext } from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ابدأ موقعك | فورما",
  description: "أجب على سؤالين بسيطين واحصل على موقع عربي جاهز خلال دقائق.",
};

export default async function StartPage() {
  const context = await getAuthContext();
  if (!context) redirect("/login?next=%2Fstart");

  const { user } = context;
  const metadata = user.user_metadata ?? {};
  const fullName =
    (typeof metadata.full_name === "string" && metadata.full_name) ||
    (typeof metadata.name === "string" && metadata.name) ||
    null;

  return <StartFlow userName={fullName} />;
}
