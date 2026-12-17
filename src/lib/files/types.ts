import type { Json } from "@/lib/supabase/types";

/** A single text file generated for a website project. */
export type SiteFile = {
  path: string;
  content: string;
};

export type SiteFileMap = Record<string, string>;

export type SnapshotPayload = {
  files: SiteFile[];
  label: string | null;
  summary: string | null;
  metadata?: Json;
  createdAt?: string;
};

export function toFileMap(files: SiteFile[]): SiteFileMap {
  const map: SiteFileMap = {};
  for (const file of files) map[file.path] = file.content;
  return map;
}

export function fromFileMap(map: SiteFileMap): SiteFile[] {
  return Object.keys(map)
    .sort((a, b) => a.localeCompare(b))
    .map((path) => ({ path, content: map[path] ?? "" }));
}

export function fileCount(map: SiteFileMap): number {
  return Object.keys(map).length;
}
