import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CREDIT_COSTS, PLAN_CONFIG, PLAN_ORDER, planConfig } from "@/lib/plans";

const migrationSql = readFileSync(
  fileURLToPath(new URL("../supabase/migrations/0001_init.sql", import.meta.url)),
  "utf8",
);

function plansFromSql(): Array<{
  code: string;
  priceSar: number;
  monthlyCredits: number;
  maxProjects: number;
}> {
  const insert = migrationSql.match(
    /insert into public\.plans[\s\S]*?values([\s\S]*?)on conflict/i,
  );
  if (!insert) throw new Error("Could not find the plans seed in the migration.");

  const rows: Array<{
    code: string;
    priceSar: number;
    monthlyCredits: number;
    maxProjects: number;
  }> = [];
  const pattern =
    /\(\s*'(free|pro|business)'\s*,\s*'(?:[^']|'')*'\s*,\s*'(?:[^']|'')*'\s*,\s*([\d.]+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*\d+\s*\)/g;
  for (const match of insert[1]!.matchAll(pattern)) {
    rows.push({
      code: match[1]!,
      priceSar: Number(match[2]),
      monthlyCredits: Number(match[3]),
      maxProjects: Number(match[4]),
    });
  }
  return rows;
}

describe("plan configuration", () => {
  it("matches the seeded plans in the SQL migration", () => {
    const rows = plansFromSql();
    expect(rows).toHaveLength(3);

    for (const row of rows) {
      const config = PLAN_CONFIG[row.code as keyof typeof PLAN_CONFIG];
      expect(config, `missing config for ${row.code}`).toBeDefined();
      expect(config.priceSar).toBe(row.priceSar);
      expect(config.monthlyCredits).toBe(row.monthlyCredits);
      expect(config.maxProjects).toBe(row.maxProjects);
      expect(config.code).toBe(row.code);
    }
  });

  it("makes the product fully free", () => {
    for (const code of PLAN_ORDER) {
      expect(PLAN_CONFIG[code]).toMatchObject({
        priceSar: 0,
        monthlyCredits: 999999,
        maxProjects: 999999,
        selfServe: true,
      });
    }
    expect(PLAN_ORDER).toEqual(["free", "pro", "business"]);
  });

  it("falls back to the free plan for unknown values", () => {
    expect(planConfig(undefined)).toBe(PLAN_CONFIG.free);
    expect(planConfig(null)).toBe(PLAN_CONFIG.free);
    expect(planConfig("enterprise")).toBe(PLAN_CONFIG.free);
    expect(planConfig("pro")).toBe(PLAN_CONFIG.pro);
    expect(planConfig("business")).toBe(PLAN_CONFIG.business);
  });

  it("does not charge credits for generation or edits", () => {
    expect(CREDIT_COSTS.generation).toBe(0);
    expect(CREDIT_COSTS.edit).toBe(0);
  });
});
