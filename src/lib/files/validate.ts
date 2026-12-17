import { AppError } from "@/lib/errors";
import type { SiteFile, SiteFileMap } from "./types";

export const MAX_FILES = 60;
export const MAX_FILE_BYTES = 512 * 1024;
export const MAX_TOTAL_BYTES = 8 * 1024 * 1024;
export const MAX_FILE_PATH_LENGTH = 120;

const PATH_SEGMENT_PATTERN = /^[A-Za-z0-9._-]+$/;
const ALLOWED_EXTENSIONS = new Set([
  "html",
  "css",
  "js",
  "mjs",
  "svg",
  "json",
  "txt",
  "xml",
  "webmanifest",
]);

const encoder = new TextEncoder();

function invalid(message: string): never {
  throw new AppError("FILE_VALIDATION_FAILED", message, 422);
}

export function byteLength(value: string): number {
  return encoder.encode(value).length;
}

/**
 * Normalizes a generated path and rejects anything that could escape the
 * project root or collide with server files.
 */
export function normalizeFilePath(raw: string): string {
  if (typeof raw !== "string") invalid("File path must be a string.");
  const trimmed = raw.trim();
  if (!trimmed) invalid("A generated file has an empty path.");
  if (trimmed.length > MAX_FILE_PATH_LENGTH) {
    invalid("A generated file path is too long.");
  }
  if (trimmed.includes("\\") || trimmed.includes("\0")) {
    invalid("A generated file path contains an unsafe character.");
  }
  if (trimmed.startsWith("/") || /^[A-Za-z]:/.test(trimmed)) {
    invalid("Absolute file paths are not allowed.");
  }

  const withoutPrefix = trimmed.replace(/^(\.\/)+/, "");
  const segments = withoutPrefix.split("/");
  if (segments.length === 0) invalid("A generated file has an empty path.");

  for (const segment of segments) {
    if (
      segment === "" ||
      segment === "." ||
      segment === ".." ||
      segment.startsWith(".")
    ) {
      invalid("A generated file path is invalid.");
    }
    if (!PATH_SEGMENT_PATTERN.test(segment)) {
      invalid("A generated file path contains unsupported characters.");
    }
  }

  const path = segments.join("/");
  if (path.length > MAX_FILE_PATH_LENGTH) {
    invalid("A generated file path is too long.");
  }

  const extension = path.includes(".")
    ? path.slice(path.lastIndexOf(".") + 1).toLowerCase()
    : "";
  if (!ALLOWED_EXTENSIONS.has(extension)) {
    invalid(`File type .${extension || "(none)"} is not allowed.`);
  }

  return path;
}

export function validateFileContent(path: string, content: string): string {
  if (typeof content !== "string") {
    invalid("Generated file content must be text.");
  }
  if (content.includes("\0")) {
    invalid("Generated file content contains invalid binary data.");
  }
  const bytes = byteLength(content);
  if (bytes > MAX_FILE_BYTES) {
    invalid(`The file ${path} is larger than the 512KB limit.`);
  }
  return content;
}

export type ValidatedFiles = {
  files: SiteFile[];
  map: SiteFileMap;
  totalBytes: number;
};

/**
 * Validates a complete website. Used after generation and after every edit so
 * an edit can never leave the project in a broken state.
 */
export function validateSiteFiles(
  files: SiteFile[],
  options: { requireIndex?: boolean } = {},
): ValidatedFiles {
  if (!Array.isArray(files) || files.length === 0) {
    invalid("The generated website did not include any files.");
  }
  if (files.length > MAX_FILES) {
    invalid(`A website can contain at most ${MAX_FILES} files.`);
  }

  const map: SiteFileMap = {};
  const normalized: SiteFile[] = [];
  let totalBytes = 0;

  for (const file of files) {
    if (!file || typeof file !== "object") invalid("A generated file is invalid.");
    const path = normalizeFilePath(file.path);
    const content = validateFileContent(path, file.content);
    // Later duplicate entries win, which mirrors how a file system would
    // treat repeated writes.
    if (!(path in map)) normalized.push({ path, content });
    map[path] = content;
  }

  // Size limits apply to the files that will actually be stored.
  for (const content of Object.values(map)) totalBytes += byteLength(content);
  if (totalBytes > MAX_TOTAL_BYTES) {
    invalid("The generated website is too large.");
  }

  if (options.requireIndex !== false && !("index.html" in map)) {
    invalid("The generated website must include an index.html file.");
  }

  return {
    files: normalized.map((file) => ({ path: file.path, content: map[file.path] ?? "" })),
    map,
    totalBytes,
  };
}

export type EditChanges = {
  upserts: SiteFile[];
  deletes: string[];
  summary: string;
};

export type AppliedChanges = {
  files: SiteFile[];
  map: SiteFileMap;
  upserts: SiteFile[];
  deletes: string[];
  totalBytes: number;
  changed: number;
};

/**
 * Applies an AI edit to an existing project and validates the merged result.
 * Only the changed files are returned so the database commit stays surgical.
 */
export function applyFileChanges(
  existing: SiteFileMap,
  changes: EditChanges,
): AppliedChanges {
  const upserts: SiteFile[] = [];
  const upsertMap: SiteFileMap = {};

  for (const file of changes.upserts ?? []) {
    if (!file || typeof file !== "object") invalid("An edited file is invalid.");
    const path = normalizeFilePath(file.path);
    const content = validateFileContent(path, file.content);
    if (!(path in upsertMap)) upserts.push({ path, content });
    upsertMap[path] = content;
  }

  const deletes = Array.from(
    new Set((changes.deletes ?? []).map((path) => normalizeFilePath(path))),
  );

  const merged: SiteFileMap = { ...existing };
  for (const [path, content] of Object.entries(upsertMap)) merged[path] = content;

  let changed = 0;
  for (const path of deletes) {
    if (path in merged) {
      delete merged[path];
      changed += 1;
    }
  }
  for (const [path, content] of Object.entries(upsertMap)) {
    if (existing[path] !== content) changed += 1;
    else if (path in existing) {
      // No change: keep it out of the commit payload.
      const index = upserts.findIndex((file) => file.path === path);
      if (index >= 0) upserts.splice(index, 1);
    }
  }

  if (changed === 0) {
    invalid("The edit did not change any files.");
  }
  if (!("index.html" in merged)) {
    invalid("An edit cannot remove index.html without replacing it.");
  }

  const finalFiles = Object.keys(merged)
    .sort((a, b) => a.localeCompare(b))
    .map((path) => ({ path, content: merged[path] ?? "" }));

  let totalBytes = 0;
  for (const file of finalFiles) totalBytes += byteLength(file.content);
  if (totalBytes > MAX_TOTAL_BYTES) {
    invalid("The generated website is too large.");
  }

  return {
    files: finalFiles,
    map: merged,
    upserts,
    deletes: deletes.filter((path) => path in existing),
    totalBytes,
    changed,
  };
}

/** Safely parses a version snapshot saved by commit_project_files. */
export function filesFromSnapshot(snapshot: unknown): ValidatedFiles {
  if (!snapshot || typeof snapshot !== "object") {
    invalid("The saved version is not readable.");
  }
  const record = snapshot as { files?: unknown };
  if (!Array.isArray(record.files)) {
    invalid("The saved version does not contain files.");
  }
  const files: SiteFile[] = [];
  for (const entry of record.files) {
    if (!entry || typeof entry !== "object") continue;
    const file = entry as { path?: unknown; content?: unknown };
    if (typeof file.path !== "string" || typeof file.content !== "string") {
      continue;
    }
    files.push({ path: file.path, content: file.content });
  }
  return validateSiteFiles(files);
}
