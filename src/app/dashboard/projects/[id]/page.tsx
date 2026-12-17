import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { Workspace } from "@/components/workspace/workspace";
import type {
  WorkspaceMessage,
  WorkspacePreview,
  WorkspacePublication,
  WorkspaceVersion,
} from "@/components/workspace/types";
import { requireUser, ensureProfile } from "@/lib/supabase/auth";
import { assertProjectId, loadProjectBundle } from "@/lib/projects/repository";
import { buildPageHtml } from "@/lib/preview/build";
import { getConfigurationStatus } from "@/lib/env";
import { getDictionary, getLocale } from "@/lib/i18n";
import { creditsForEdit, creditsForGeneration } from "@/lib/plans";
import { isAppError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const dict = getDictionary(await getLocale());
  return { title: dict.workspace.chatTitle };
}

export default async function WorkspacePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ start?: string }>;
}) {
  const { supabase, user } = await requireUser();
  const profile = await ensureProfile({ supabase, user });
  const { id } = await params;
  const query = await searchParams;
  const locale = await getLocale();
  const dict = getDictionary(locale);

  let projectId: string;
  try {
    projectId = assertProjectId(id);
  } catch {
    notFound();
  }

  let bundle;
  try {
    bundle = await loadProjectBundle(supabase, projectId, user.id);
  } catch (error) {
    if (isAppError(error) && error.status === 404) notFound();
    throw error;
  }

  const { project, files, messages, versions, publication } = bundle;
  const hasFiles = Object.keys(files).length > 0;

  let initialPreview: WorkspacePreview | null = null;
  if (hasFiles) {
    try {
      const built = buildPageHtml(files);
      initialPreview = { html: built.html, entry: built.entry, pages: built.pages };
    } catch {
      initialPreview = null;
    }
  }

  const initialMessages: WorkspaceMessage[] = messages.map((message) => ({
    id: message.id,
    role: message.role,
    content: message.content,
    createdAt: message.created_at,
  }));

  const initialVersions: WorkspaceVersion[] = versions.map((version) => ({
    id: version.id,
    number: version.version_number,
    label: version.label,
    summary: version.summary,
    createdAt: version.created_at,
  }));

  const initialPublication: WorkspacePublication | null = publication
    ? {
        id: publication.id,
        slug: publication.slug,
        url: publication.url,
        status: publication.status,
        publishedAt: publication.published_at,
      }
    : null;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-canvas">
      <DashboardHeader dict={dict} locale={locale} profile={profile} />
      <main className="flex min-h-0 flex-1 flex-col">
        <Workspace
          dict={dict}
          locale={locale}
          profile={profile}
          project={{
            id: project.id,
            name: project.name,
            description: project.description,
            status: project.status,
            isGenerating: project.is_generating,
          }}
          initialMessages={initialMessages}
          initialVersions={initialVersions}
          initialPublication={initialPublication}
          initialPreview={initialPreview}
          hasFiles={hasFiles}
          aiConfigured={getConfigurationStatus().aiKey}
          autoStart={query.start === "1"}
          generationCost={creditsForGeneration()}
          editCost={creditsForEdit()}
        />
      </main>
    </div>
  );
}
