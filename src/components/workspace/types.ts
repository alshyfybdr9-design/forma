import type { PreviewPage } from "@/lib/preview/build";

export type WorkspaceMessage = {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  createdAt: string;
};

export type WorkspaceVersion = {
  id: string;
  number: number;
  label: string | null;
  summary: string | null;
  createdAt: string;
};

export type WorkspacePublication = {
  id: string;
  slug: string;
  url: string;
  status: "published" | "unpublished";
  publishedAt: string;
};

export type WorkspacePreview = {
  html: string;
  entry: string;
  pages: PreviewPage[];
};

export type OperationStatus = "planning" | "writing" | "saving";
