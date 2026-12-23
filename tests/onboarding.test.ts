import { describe, expect, it } from "vitest";
import {
  BUSINESS_TYPE_OPTIONS,
  GOAL_OPTIONS,
  composeOnboardingPrompt,
  deriveOnboardingProjectName,
  describeOnboarding,
  formatOnboardingUserMessage,
  getBusinessTypeLabel,
  getGoalLabel,
  isOnboardingPhoneValid,
  normalizePhone,
  onboardingSchema,
  type OnboardingInput,
} from "@/lib/onboarding";

function parse(input: OnboardingInput) {
  const result = onboardingSchema.safeParse(input);
  if (!result.success) {
    throw new Error(`Expected valid onboarding input: ${result.error.message}`);
  }
  return result.data;
}

describe("onboarding options", () => {
  it("has unique option ids across business types and goals", () => {
    expect(new Set(BUSINESS_TYPE_OPTIONS.map((option) => option.id)).size).toBe(
      BUSINESS_TYPE_OPTIONS.length,
    );
    expect(new Set(GOAL_OPTIONS.map((option) => option.id)).size).toBe(
      GOAL_OPTIONS.length,
    );
  });

  it("labels the 'other' options using the custom text", () => {
    expect(
      getBusinessTypeLabel({ businessType: "cafe" }),
    ).toBeTruthy();
    expect(
      getBusinessTypeLabel({
        businessType: "other",
        businessTypeOther: "مكتب محاسبة",
      }),
    ).toBe("مكتب محاسبة");
    expect(
      getGoalLabel({ goal: "other", goalOther: "جمع طلبات الورش" }),
    ).toBe("جمع طلبات الورش");
  });
});

describe("normalizePhone", () => {
  it("normalizes spaces, dashes and Arabic-Indic digits", () => {
    expect(normalizePhone("966 50-123-4567")).toBe("966501234567");
    expect(normalizePhone("+966501234567")).toBe("+966501234567");
    expect(normalizePhone("٠٥٥١٢٣٤٥٦٧")).toBe("0551234567");
    expect(normalizePhone("00966551234567")).toBe("+966551234567");
  });

  it("rejects invalid numbers", () => {
    expect(normalizePhone("")).toBe("");
    expect(normalizePhone("123")).toBe("");
    expect(normalizePhone("هاتف")).toBe("");
    expect(normalizePhone("1234567890123456")).toBe("");
  });
});

describe("onboardingSchema", () => {
  it("accepts the minimal two-question path and defaults optional fields", () => {
    const parsed = parse({ businessType: "cafe", goal: "call" });
    expect(parsed).toMatchObject({
      businessType: "cafe",
      goal: "call",
      businessTypeOther: "",
      goalOther: "",
      businessName: "",
      phone: "",
      details: "",
    });
  });

  it("requires custom text when 'other' is selected", () => {
    expect(
      onboardingSchema.safeParse({ businessType: "other", goal: "call" }).success,
    ).toBe(false);
    expect(
      onboardingSchema.safeParse({
        businessType: "cafe",
        goal: "other",
        goalOther: " ",
      }).success,
    ).toBe(false);
    expect(
      onboardingSchema.safeParse({
        businessType: "other",
        businessTypeOther: "مكتب محاسبة",
        goal: "other",
        goalOther: "جمع طلبات الورش",
      }).success,
    ).toBe(true);
  });

  it("rejects an invalid phone number and allows an empty one", () => {
    expect(
      onboardingSchema.safeParse({
        businessType: "clinic",
        goal: "call",
        phone: "12",
      }).success,
    ).toBe(false);
    expect(
      onboardingSchema.safeParse({
        businessType: "clinic",
        goal: "call",
        phone: "9665xxxxxxxx",
      }).success,
    ).toBe(false);
    expect(isOnboardingPhoneValid("")).toBe(true);
    expect(isOnboardingPhoneValid("966501234567")).toBe(true);
  });

  it("trims and bounds text fields", () => {
    const parsed = parse({
      businessType: "store",
      goal: "order",
      businessName: "  متجر برنس  ",
      details: "  ".repeat(50) + "منتجات",
    });
    expect(parsed.businessName).toBe("متجر برنس");
    expect(parsed.details.length).toBeLessThanOrEqual(1200);
    expect(
      onboardingSchema.safeParse({
        businessType: "store",
        goal: "order",
        details: "x".repeat(1201),
      }).success,
    ).toBe(false);
  });
});

describe("composeOnboardingPrompt", () => {
  it("builds a prompt with the business type, goal and no fake phone number", () => {
    const prompt = composeOnboardingPrompt(parse({ businessType: "cafe", goal: "call" }));
    expect(prompt).toContain("مقهى أو كافيه");
    expect(prompt).toContain("أن يتصل الزائر");
    expect(prompt).toContain("لا تخترع أرقام");
    expect(prompt).toContain("لم يذكر صاحب النشاط اسمًا تجاريًا");
    expect(prompt).toContain("IBM Plex Sans Arabic");
    expect(prompt.length).toBeGreaterThan(100);
    expect(prompt.length).toBeLessThanOrEqual(2000);
  });

  it("includes the business name and phone links when provided", () => {
    const prompt = composeOnboardingPrompt(
      parse({
        businessType: "cafe",
        goal: "call",
        businessName: "مقهى رشفة",
        phone: "966 50 123 4567",
        details: "جلسات خارجية وقهوة مختصة",
      }),
    );
    expect(prompt).toContain("مقهى رشفة");
    expect(prompt).toContain("tel:966501234567");
    expect(prompt).toContain("جلسات خارجية وقهوة مختصة");
  });

  it("uses wa.me for WhatsApp goals and respects custom 'other' labels", () => {
    const prompt = composeOnboardingPrompt(
      parse({
        businessType: "store",
        goal: "whatsapp",
        phone: "+966551234567",
      }),
    );
    expect(prompt).toContain("https://wa.me/966551234567");
    expect(prompt).toContain("متجر أو متجر إلكتروني");

    const custom = composeOnboardingPrompt(
      parse({
        businessType: "other",
        businessTypeOther: "مكتب محاسبة",
        goal: "other",
        goalOther: "حجز استشارة",
      }),
    );
    expect(custom).toContain("مكتب محاسبة");
    expect(custom).toContain("حجز استشارة");
  });

  it("caps very long details without cutting the core instructions", () => {
    const prompt = composeOnboardingPrompt(
      parse({
        businessType: "restaurant",
        goal: "order",
        businessName: "مطعم",
        phone: "966501234567",
        details: "ط".repeat(1200),
      }),
    );
    expect(prompt.length).toBeLessThanOrEqual(2000);
    expect(prompt).toContain("IBM Plex Sans Arabic");
    expect(prompt).toContain("966501234567");
    expect(prompt).toContain("تفاصيل إضافية");
    expect(prompt).not.toContain("ط".repeat(1200));
  });
});

describe("project name and description helpers", () => {
  it("prefers the business name, then the type label, then custom type", () => {
    expect(
      deriveOnboardingProjectName(
        parse({ businessType: "clinic", goal: "book", businessName: "عيادة نور" }),
      ),
    ).toBe("عيادة نور");
    expect(
      deriveOnboardingProjectName(parse({ businessType: "salon", goal: "book" })),
    ).toBe("صالون");
    expect(
      deriveOnboardingProjectName(
        parse({
          businessType: "other",
          businessTypeOther: "قاعة أفراح",
          goal: "visit",
        }),
      ),
    ).toBe("قاعة أفراح");
  });

  it("builds a friendly studio chat message without the hidden generation prompt", () => {
    const message = formatOnboardingUserMessage(
      parse({
        businessType: "cafe",
        goal: "call",
        businessName: "مقهى رشفة",
        details: "قهوة مختصة\nوجلسات خارجية",
      }),
    );
    expect(message).toContain("مقهى أو كافيه");
    expect(message).toContain("اسم النشاط: «مقهى رشفة»");
    expect(message).toContain("قهوة مختصة وجلسات خارجية");
    expect(message).not.toContain("IBM Plex Sans Arabic");
    expect(message).not.toContain("tel:");
    expect(message.length).toBeLessThanOrEqual(800);
  });

  it("builds a short Arabic description", () => {
    const description = describeOnboarding(
      parse({
        businessType: "cafe",
        goal: "visit",
        businessName: "مقهى رشفة",
        details: "قهوة مختصة في الرياض",
      }),
    );
    expect(description).toContain("مقهى رشفة");
    expect(description).toContain("يزورون المحل");
    expect(description).toContain("قهوة مختصة في الرياض");
    expect(description.length).toBeLessThanOrEqual(500);
  });
});
