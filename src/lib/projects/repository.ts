import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/errors";
import type { SiteFileMap } from "@/lib/files/types";
import type {
  Database,
  MessageRow,
  ProjectPublicationRow,
  ProjectRow,
  ProjectVersionRow,
  UsageTransactionRow,
} from "@/lib/supabase/types";
import type { SnapshotPayload } from "@/lib/files/types";

type Client = SupabaseClient<Database>;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function assertProjectId(value: string): string {
  if (!UUID_PATTERN.test(value)) {
    throw new AppError("PROJECT_NOT_FOUND", "The project was not found.", 404);
  }
  return value;
}

export async function listProjects(
  supabase: Client,
  userId: string,
): Promise<ProjectRow[]> {
  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  if (error) throw new AppError("PROJECTS_FAILED", "Could not load your projects.", 500);
  return data ?? [];
}

export async function getProject(
  supabase: Client,
  projectId: string,
  userId: string,
): Promise<ProjectRow> {
  assertProjectId(projectId);
  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .eq("id", projectId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    if (error.code === "22P02") {
      throw new AppError("PROJECT_NOT_FOUND", "The project was not found.", 404);
    }
    throw new AppError("PROJECTS_FAILED", "Could not load the project.", 500);
  }
  if (!data) {
    throw new AppError("PROJECT_NOT_FOUND", "The project was not found.", 404);
  }
  return data;
}

export async function getProjectFiles(
  supabase: Client,
  projectId: string,
): Promise<SiteFileMap> {
  const { data, error } = await supabase
    .from("project_files")
    .select("file_path,file_content")
    .eq("project_id", projectId);
  if (error) throw new AppError("PROJECTS_FAILED", "Could not load project files.", 500);
  const map: SiteFileMap = {};
  for (const file of data ?? []) map[file.file_path] = file.file_content;
  return map;
}

export async function getConversation(
  supabase: Client,
  projectId: string,
): Promise<{ id: string } | null> {
  const { data, error } = await supabase
    .from("conversations")
    .select("id")
    .eq("project_id", projectId)
    .maybeSingle();
  if (error) throw new AppError("PROJECTS_FAILED", "Could not load the conversation.", 500);
  return data;
}

export async function getMessages(
  supabase: Client,
  conversationId: string,
): Promise<MessageRow[]> {
  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true })
    .limit(200);
  if (error) throw new AppError("PROJECTS_FAILED", "Could not load messages.", 500);
  return data ?? [];
}

export async function insertMessage(
  supabase: Client,
  input: {
    conversationId: string;
    role: "user" | "assistant";
    content: string;
    metadata?: Record<string, unknown>;
  },
): Promise<MessageRow> {
  const { data, error } = await supabase
    .from("messages")
    .insert({
      conversation_id: input.conversationId,
      role: input.role,
      content: input.content.slice(0, 20_000),
      metadata: (input.metadata ?? {}) as MessageRow["metadata"],
    })
    .select("*")
    .single();
  if (error) throw new AppError("PROJECTS_FAILED", "Could not save the message.", 500);
  return data;
}

export async function getVersions(
  supabase: Client,
  projectId: string,
  limit = 30,
): Promise<ProjectVersionRow[]> {
  const { data, error } = await supabase
    .from("project_versions")
    .select("*")
    .eq("project_id", projectId)
    .order("version_number", { ascending: false })
    .limit(limit);
  if (error) throw new AppError("PROJECTS_FAILED", "Could not load versions.", 500);
  return data ?? [];
}

export async function getVersion(
  supabase: Client,
  projectId: string,
  versionId: string,
): Promise<ProjectVersionRow> {
  if (!UUID_PATTERN.test(versionId)) {
    throw new AppError("VERSION_NOT_FOUND", "The version was not found.", 404);
  }
  const { data, error } = await supabase
    .from("project_versions")
    .select("*")
    .eq("id", versionId)
    .eq("project_id", projectId)
    .maybeSingle();
  if (error) throw new AppError("PROJECTS_FAILED", "Could not load the version.", 500);
  if (!data) throw new AppError("VERSION_NOT_FOUND", "The version was not found.", 404);
  return data;
}

export async function getPublication(
  supabase: Client,
  projectId: string,
): Promise<ProjectPublicationRow | null> {
  const { data, error } = await supabase
    .from("project_publications")
    .select("*")
    .eq("project_id", projectId)
    .maybeSingle();
  if (error) throw new AppError("PROJECTS_FAILED", "Could not load publishing status.", 500);
  return data;
}

export async function getTransactions(
  supabase: Client,
  userId: string,
  limit = 12,
): Promise<UsageTransactionRow[]> {
  const { data, error } = await supabase
    .from("usage_transactions")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) return [];
  return data ?? [];
}

export type ProjectBundle = {
  project: ProjectRow;
  files: SiteFileMap;
  conversation: { id: string } | null;
  messages: MessageRow[];
  versions: ProjectVersionRow[];
  publication: ProjectPublicationRow | null;
};

export async function loadProjectBundle(
  supabase: Client,
  projectId: string,
  userId: string,
): Promise<ProjectBundle> {
  const project = await getProject(supabase, projectId, userId);
  const [files, conversation] = await Promise.all([
    getProjectFiles(supabase, projectId),
    getConversation(supabase, projectId),
  ]);
  const [messages, versions, publication] = await Promise.all([
    conversation ? getMessages(supabase, conversation.id) : Promise.resolve([]),
    getVersions(supabase, projectId),
    getPublication(supabase, projectId),
  ]);
  return { project, files, conversation, messages, versions, publication };
}

export function snapshotPayload(snapshot: unknown): SnapshotPayload | null {
  if (!snapshot || typeof snapshot !== "object") return null;
  const record = snapshot as Partial<SnapshotPayload>;
  if (!Array.isArray(record.files)) return null;
  return record as SnapshotPayload;
}
