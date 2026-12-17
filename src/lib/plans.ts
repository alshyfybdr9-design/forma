export type PlanCode = "free" | "pro" | "business";

export type PlanConfig = {
  code: PlanCode;
  priceSar: number;
  monthlyCredits: number;
  maxProjects: number;
  selfServe: boolean;
};

/**
 * Display/pricing configuration. Database enforcement lives in
 * supabase/migrations/0001_init.sql (plans table + functions) and the two must
 * stay in sync — see tests/plan-config.test.ts.
 */
export const PLAN_CONFIG: Record<PlanCode, PlanConfig> = {
  free: {
    code: "free",
    priceSar: 0,
    monthlyCredits: 999999,
    maxProjects: 999999,
    selfServe: true,
  },
  pro: {
    code: "pro",
    priceSar: 0,
    monthlyCredits: 999999,
    maxProjects: 999999,
    selfServe: true,
  },
  business: {
    code: "business",
    priceSar: 0,
    monthlyCredits: 999999,
    maxProjects: 999999,
    selfServe: true,
  },
};

export const CREDIT_COSTS = {
  generation: 0,
  edit: 0,
} as const;

export const PLAN_ORDER: PlanCode[] = ["free", "pro", "business"];

export function planConfig(plan: string | null | undefined): PlanConfig {
  if (plan === "pro" || plan === "business") return PLAN_CONFIG[plan];
  return PLAN_CONFIG.free;
}

export function creditsForGeneration(): number {
  return CREDIT_COSTS.generation;
}

export function creditsForEdit(): number {
  return CREDIT_COSTS.edit;
}
