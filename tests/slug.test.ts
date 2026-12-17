import { describe, expect, it } from "vitest";
import {
  SLUG_PATTERN,
  isValidSlug,
  normalizeSlugInput,
  slugify,
} from "@/lib/publish/slug";
import { clientSlug } from "@/lib/format";

describe("slugify", () => {
  it("creates readable slugs from latin names", () => {
    expect(slugify("My Studio Site")).toBe("my-studio-site");
    expect(slugify("  Café  & Co.  ")).toBe("cafe-co");
    expect(slugify("Already--Slugged")).toBe("already-slugged");
  });

  it("falls back to a random site slug for Arabic or very short names", () => {
    const arabic = slugify("موقعي الجديد");
    expect(arabic).toMatch(/^site-[a-f0-9]{8}$/);
    expect(slugify("a")).toMatch(/^site-[a-f0-9]{8}$/);
    expect(slugify("ab")).toMatch(/^site-[a-f0-9]{8}$/);
  });

  it("limits generated slugs to 40 characters", () => {
    expect(slugify("a".repeat(80)).length).toBeLessThanOrEqual(40);
  });
});

describe("isValidSlug", () => {
  it("enforces the database slug pattern", () => {
    expect(isValidSlug("my-site")).toBe(true);
    expect(isValidSlug("abc")).toBe(true);
    expect(isValidSlug("a1b")).toBe(true);
    expect(isValidSlug("site-1234abcd")).toBe(true);
    expect(isValidSlug("ab")).toBe(false);
    expect(isValidSlug("-leading")).toBe(false);
    expect(isValidSlug("trailing-")).toBe(false);
    expect(isValidSlug("UPPER")).toBe(false);
    expect(isValidSlug("with space")).toBe(false);
    expect(isValidSlug("a".repeat(49))).toBe(false);
    expect(SLUG_PATTERN.test("my-site")).toBe(true);
  });
});

describe("normalizeSlugInput", () => {
  it("cleans user input without adding a random fallback", () => {
    expect(normalizeSlugInput("  My Site! ")).toBe("my-site");
    expect(normalizeSlugInput("--Hello--World--")).toBe("hello-world");
    expect(normalizeSlugInput("مرحبا")).toBe("");
    expect(normalizeSlugInput("a".repeat(80)).length).toBeLessThanOrEqual(48);
  });
});

describe("clientSlug", () => {
  it("mirrors the server slug behavior for ASCII names", () => {
    expect(clientSlug("My Studio")).toBe("my-studio");
    expect(clientSlug("Café & Co.")).toBe("cafe-co");
    expect(clientSlug("---")).toBe("");
    expect(clientSlug("a".repeat(80)).length).toBeLessThanOrEqual(40);
  });
});
