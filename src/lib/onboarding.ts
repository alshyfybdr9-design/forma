import { z } from "zod";

export const BUSINESS_TYPES = [
  "cafe",
  "restaurant",
  "store",
  "clinic",
  "salon",
  "realestate",
  "services",
  "other",
] as const;

export type BusinessType = (typeof BUSINESS_TYPES)[number];

export const GOALS = [
  "call",
  "whatsapp",
  "book",
  "order",
  "visit",
  "learn",
  "other",
] as const;

export type Goal = (typeof GOALS)[number];

export type OnboardingOption<T extends string> = {
  id: T;
  label: string;
  hint: string;
  projectName?: string;
};

export const BUSINESS_TYPE_OPTIONS: OnboardingOption<BusinessType>[] = [
  { id: "cafe", label: "مقهى أو كافيه", hint: "قهوة وحلويات وجلسات", projectName: "مقهى" },
  { id: "restaurant", label: "مطعم أو مطبخ", hint: "أكلات وتوصيل وطلبات", projectName: "مطعم" },
  { id: "store", label: "متجر أو متجر إلكتروني", hint: "منتجات وطلبات شراء", projectName: "متجر" },
  { id: "clinic", label: "عيادة أو مركز صحي", hint: "مواعيد وخدمات طبية", projectName: "عيادة" },
  { id: "salon", label: "صالون أو مركز تجميل", hint: "خدمات وحجوزات", projectName: "صالون" },
  { id: "realestate", label: "عقارات", hint: "وحدات ومشاريع وعروض", projectName: "موقع عقاري" },
  { id: "services", label: "خدمات ومهن", hint: "صيانة وتركيب واستشارات", projectName: "موقع خدمات" },
  { id: "other", label: "نشاط آخر", hint: "اكتب لنا نوع نشاطك", projectName: "موقعي" },
];

export const GOAL_OPTIONS: OnboardingOption<Goal>[] = [
  { id: "call", label: "يتصلون فيني", hint: "زر اتصال واضح في كل مكان" },
  { id: "whatsapp", label: "يراسلوني واتساب", hint: "زر واتساب بارز وسهل" },
  { id: "book", label: "يحجزون موعد", hint: "زر حجز ونموذج سريع" },
  { id: "order", label: "يطلبون أو يشترون", hint: "اعرض المنتجات وزر الطلب" },
  { id: "visit", label: "يزورون المحل", hint: "الموقع وساعات العمل" },
  { id: "learn", label: "يعرفون أكثر عن النشاط", hint: "تعريف واضح يبني الثقة" },
  { id: "other", label: "هدف آخر", hint: "اكتب لنا هدفك" },
];

const BUSINESS_TYPE_LABELS = Object.fromEntries(
  BUSINESS_TYPE_OPTIONS.map((option) => [option.id, option.label]),
) as Record<BusinessType, string>;

const GOAL_LABELS = Object.fromEntries(
  GOAL_OPTIONS.map((option) => [option.id, option.label]),
) as Record<Goal, string>;

const BUSINESS_TYPE_PROJECT_NAMES = Object.fromEntries(
  BUSINESS_TYPE_OPTIONS.map((option) => [option.id, option.projectName ?? option.label]),
) as Record<BusinessType, string>;

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

function toAsciiDigits(value: string): string {
  return value.replace(/[٠-٩۰-۹]/g, (char) => {
    const arabicIndex = ARABIC_DIGITS.indexOf(char);
    if (arabicIndex >= 0) return String(arabicIndex);
    const persianIndex = PERSIAN_DIGITS.indexOf(char);
    return persianIndex >= 0 ? String(persianIndex) : char;
  });
}

/**
 * Normalizes a user-entered phone number for tel:/wa.me links.
 * Returns an empty string when the value is not a valid phone number.
 */
export function normalizePhone(value: string): string {
  if (!value) return "";
  let phone = toAsciiDigits(value).replace(/[\s\-().]/g, "");
  if (phone.startsWith("00")) phone = `+${phone.slice(2)}`;
  return /^\+?\d{7,15}$/.test(phone) ? phone : "";
}

export function isOnboardingPhoneValid(value: string): boolean {
  return !value.trim() || Boolean(normalizePhone(value));
}

const optionalText = (max: number) => z.string().trim().max(max).optional().default("");

export const onboardingSchema = z
  .object({
    businessType: z.enum(BUSINESS_TYPES),
    businessTypeOther: optionalText(80),
    goal: z.enum(GOALS),
    goalOther: optionalText(80),
    businessName: optionalText(80),
    phone: optionalText(24),
    details: optionalText(1200),
  })
  .superRefine((value, ctx) => {
    if (value.businessType === "other" && value.businessTypeOther.length < 2) {
      ctx.addIssue({
        code: "custom",
        path: ["businessTypeOther"],
        message: "Describe the business type.",
      });
    }
    if (value.goal === "other" && value.goalOther.length < 2) {
      ctx.addIssue({
        code: "custom",
        path: ["goalOther"],
        message: "Describe the website goal.",
      });
    }
    if (value.phone && !normalizePhone(value.phone)) {
      ctx.addIssue({
        code: "custom",
        path: ["phone"],
        message: "Enter a valid phone number.",
      });
    }
  });

export type OnboardingAnswers = z.output<typeof onboardingSchema>;
export type OnboardingInput = z.input<typeof onboardingSchema>;

export function getBusinessTypeLabel(answers: {
  businessType: BusinessType;
  businessTypeOther?: string;
}): string {
  if (answers.businessType === "other") {
    return answers.businessTypeOther?.trim() || BUSINESS_TYPE_LABELS.other;
  }
  return BUSINESS_TYPE_LABELS[answers.businessType];
}

export function getGoalLabel(answers: {
  goal: Goal;
  goalOther?: string;
}): string {
  if (answers.goal === "other") {
    return answers.goalOther?.trim() || GOAL_LABELS.other;
  }
  return GOAL_LABELS[answers.goal];
}

function goalInstruction(answers: OnboardingAnswers): string {
  switch (answers.goal) {
    case "call": {
      const phone = normalizePhone(answers.phone);
      return phone
        ? `الهدف الأساسي: أن يتصل الزائر بالنشاط. اجعل زر الاتصال بارزًا في أعلى الصفحة وأعد زر الاتصال في مواضع مناسبة، واستخدم رابط tel:${phone} في كل أزرار الاتصال.`
        : "الهدف الأساسي: أن يتصل الزائر بالنشاط. اجعل زر الاتصال بارزًا في أعلى الصفحة وأعد زر الاتصال في مواضع مناسبة، واعرض نموذج تواصل قصيرًا بدل اختراع رقم هاتف.";
    }
    case "whatsapp": {
      const phone = normalizePhone(answers.phone);
      const digits = phone.replace(/\D/g, "");
      return digits
        ? `الهدف الأساسي: أن يراسل الزائر النشاط عبر واتساب. اجعل زر واتساب بارزًا في أعلى الصفحة وفي مواضع مناسبة، واستخدم رابط https://wa.me/${digits} في كل أزرار واتساب.`
        : "الهدف الأساسي: أن يراسل الزائر النشاط عبر واتساب. اجعل زر مراسلة بارزًا يفتح نموذج تواصل قصيرًا داخل الصفحة، ولا تخترع رقم واتساب.";
    }
    case "book":
      return "الهدف الأساسي: حجز موعد. اجعل زر «احجز موعدك» بارزًا في أعلى الصفحة، وأضف قسم حجز واضحًا يعرض الخدمات والأوقات المتاحة ونموذج حجز سهلًا.";
    case "order":
      return "الهدف الأساسي: الطلب أو الشراء. اعرض المنتجات أو الخدمات بشكل شهي مع أسماء وأسعار ووصف قصير، وأضف أزرار «اطلب الآن» واضحة مع طريقة طلب بسيطة.";
    case "visit":
      return "الهدف الأساسي: زيارة المحل. أضف قسم الموقع وساعات العمل وأزرار «اتجاهات الموقع» مع تفاصيل تسهّل الوصول، دون اختراع عنوان إن لم يُذكر.";
    case "learn":
      return "الهدف الأساسي: تعريف الزوار بالنشاط وبناء الثقة. اجعل المحتوى واضحًا ومنظمًا: من نحن، الخدمات أو المنتجات، لماذا نحن، وأسئلة شائعة قصيرة.";
    case "other":
      return `الهدف الأساسي: ${getGoalLabel(answers)}. اجعل هذا الهدف أوضح رسالة وأبرز زر في الصفحة، واكتب المحتوى كله لخدمته.`;
  }
}

export function composeOnboardingPrompt(answers: OnboardingAnswers): string {
  const businessLabel = getBusinessTypeLabel(answers);
  const businessName = answers.businessName.trim();
  const phone = normalizePhone(answers.phone);
  const details = answers.details.trim();

  const head = [
    `أنشئ موقعًا إلكترونيًا عربيًا احترافيًا ومتجاوبًا بالكامل لنشاط: «${businessLabel}».`,
    goalInstruction(answers),
    businessName
      ? `اسم النشاط التجاري: «${businessName}». اجعله ظاهرًا في الشعار اللفظي والعنوان والفوتر.`
      : "لم يذكر صاحب النشاط اسمًا تجاريًا؛ اقترح اسمًا عربيًا قصيرًا ومناسبًا للنشاط واستخدمه بهدوء في الهوية.",
    phone
      ? `رقم التواصل: ${phone}. استخدمه في أزرار التواصل والفوتر بالشكل المناسب، ولا تخترع أرقامًا أخرى.`
      : "لم يُذكر رقم تواصل؛ لا تخترع أرقام هاتف أو عناوين وهمية.",
  ].join("\n");

  const tail = [
    "اجعل التصميم مميزًا ومخصصًا لهذا النشاط: هوية بصرية مناسبة لجمهوره، تسلسل بصري واضح، مساحات مريحة، وخطوط عربية أنيقة (مثل IBM Plex Sans Arabic). تأكد من الاتجاه RTL الأصلي ومن التناسق الكامل من شاشة الجوال 360px إلى سطح المكتب.",
    "اكتب نصوصًا عربية فصيحة وسهلة وقريبة من السوق، ونادِ الزائر بالإجراء المطلوب في أكثر من موضع دون إزعاج. لا تخترع جوائز أو أرقام مبيعات أو شهادات عملاء أو عناوين غير مذكورة.",
    "تأكد أن كل الأزرار والروابط تعمل، وأن الموقع سريع وسهل الاستخدام. لا تذكر أنك ذكاء اصطناعي ولا تشرح كيف بُني الموقع.",
  ].join("\n");

  const detailsBudget = Math.max(0, 2000 - head.length - tail.length - 70);
  const clippedDetails = details.slice(0, Math.min(details.length, detailsBudget)).trim();
  const detailsBlock = clippedDetails
    ? `تفاصيل إضافية من صاحب النشاط (التزم بها):\n${clippedDetails}`
    : "";

  return [head, detailsBlock, tail].filter(Boolean).join("\n\n").slice(0, 2000).trim();
}

export function deriveOnboardingProjectName(answers: OnboardingAnswers): string {
  const businessName = answers.businessName.trim();
  if (businessName) return businessName.slice(0, 80);
  if (answers.businessType === "other" && answers.businessTypeOther.trim()) {
    return answers.businessTypeOther.trim().slice(0, 80);
  }
  return BUSINESS_TYPE_PROJECT_NAMES[answers.businessType].slice(0, 80);
}

/**
 * Friendly first chat message shown to the owner inside the studio. The
 * technical generation prompt lives separately in message metadata.prompt.
 */
export function formatOnboardingUserMessage(answers: OnboardingAnswers): string {
  const parts = [`أريد موقعًا لنشاط «${getBusinessTypeLabel(answers)}»`];
  parts.push(`الهدف: ${getGoalLabel(answers)}`);
  const name = answers.businessName.trim();
  if (name) parts.push(`اسم النشاط: «${name}»`);
  const details = answers.details.replace(/\s+/g, " ").trim();
  if (details) parts.push(`تفاصيل إضافية: ${details}`);
  return parts.join(" — ").slice(0, 800);
}

export function describeOnboarding(answers: OnboardingAnswers): string {
  const parts = [
    getBusinessTypeLabel(answers),
    answers.businessName.trim() ? `باسم «${answers.businessName.trim()}»` : "",
    `الهدف: ${getGoalLabel(answers)}`,
  ].filter(Boolean);
  const details = answers.details.replace(/\s+/g, " ").trim();
  if (details) parts.push(details.slice(0, 180));
  return parts.join(" — ").slice(0, 500);
}
