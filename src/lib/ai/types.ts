import type { SiteFile, SiteFileMap } from "@/lib/files/types";

export type ChatRole = "user" | "assistant";
export type ChatImage = {
  mimeType: string;
  data: string; // base64 (no data: prefix)
  label?: string;
};
export type ChatTurn = { role: ChatRole; content: string; images?: ChatImage[] };

export type GenerateInput = {
  messages: ChatTurn[];
  locale: "ar" | "en";
  signal?: AbortSignal;
};

export type GenerateOutput = {
  name?: string;
  summary: string;
  files: SiteFile[];
};

export type EditInput = {
  messages: ChatTurn[];
  locale: "ar" | "en";
  files: SiteFileMap;
  signal?: AbortSignal;
};

export type EditOutput = {
  summary: string;
  upserts: SiteFile[];
  deletes: string[];
};

export interface AIProvider {
  readonly id: string;
  generate(input: GenerateInput): Promise<GenerateOutput>;
  edit(input: EditInput): Promise<EditOutput>;
}
