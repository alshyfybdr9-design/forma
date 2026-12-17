import type { Locale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

type Variant = "restaurant" | "portfolio" | "shop" | "company";

const NAV = "text-[clamp(4px,1.05cqw,12px)] leading-none";
const EYEBROW = "text-[clamp(3.5px,0.9cqw,10px)] leading-none";
const BODY = "text-[clamp(4px,1.1cqw,13px)]";
const HEADLINE = "text-[clamp(17px,5.4cqw,58px)]";

const COPY = {
  ar: {
    restaurant: {
      brand: "تافولا",
      nav: ["القائمة", "قصتنا", "المعرض"],
      navCta: "احجز طاولة",
      eyebrow: "مطبخ إيطالي · الرياض",
      title1: "مائدة تُروى",
      title2: "بالضوء والملح.",
      body: "أطباق موسمية، ضوء خافت، وغرفة صُممت لتبقى فيها أطول.",
      cta: "احجز طاولتك",
      cta2: "استعرض القائمة",
      dish: "تورتيليني الكمأة",
      price: "١٤٠ ر.س",
      footer: ["مفتوح يوميًا · ٦م — ١٢م", "٤.٩ ★ · ١٬٢٤٠ تقييم", "حي السفارات"],
    },
    portfolio: {
      brand: "نُور",
      nav: ["أعمالي", "نبذة", "تواصل"],
      badge: "متاحة لمشاريع ٢٠٢٦",
      eyebrow: "تصميم هوية بصرية · جدة",
      title1: "أصمّم علامات",
      title2: "تُشبه أصحابها.",
      body: "هويات وتغليف وتجارب بصرية هادئة تعيش طويلًا.",
      works: [
        ["مقهى سُكون", "هوية بصرية"],
        ["زيتون البيت", "تغليف"],
        ["معرض ضياء", "توجيه فني"],
      ],
    },
    shop: {
      announce: "شحن مجاني داخل المملكة للطلبات فوق ٣٠٠ ر.س",
      brand: "ميساء",
      nav: ["المجموعة", "الورشة", "القصة"],
      bag: "الحقيبة (٢)",
      eyebrow: "مصنوع يدويًا · الرياض",
      title1: "قطع تُروى،",
      title2: "لا تُلبس فقط.",
      body: "مجوهرات محدودة من الذهب والفضة، تُصنع على مهل.",
      cta: "تسوّق المجموعة",
      products: [
        ["خاتم الغزال", "٤٨٠ ر.س", "جديد"],
        ["طوق النور", "٦٢٠ ر.س", ""],
      ],
      footer: ["صناعة يدوية بالكامل", "٢٤ قطعة فقط هذا الموسم"],
    },
    company: {
      brand: "أُفُق",
      nav: ["الخدمات", "أعمالنا", "رؤى"],
      navCta: "احجز جلسة",
      eyebrow: "استشارات أعمال · الرياض",
      title1: "وضوحٌ للشركات",
      title2: "الطموحة.",
      body: "نساعد القادة على تحويل الاستراتيجية إلى نموّ قابل للقياس.",
      cta: "ابدأ مشروعك",
      cta2: "شاهد أعمالنا",
      chartTitle: "نمو الإيرادات",
      chartValue: "+٣٨٪",
      chartFoot: "آخر ٦ أشهر",
      stats: [
        ["١٨", "سوقًا"],
        ["٩٢٪", "رضا العملاء"],
        ["٤٠+", "عميلًا"],
      ],
      clientsLabel: "يثق بنا",
      clients: ["رِواق", "مدار", "نخيل", "سدرة"],
    },
  },
  en: {
    restaurant: {
      brand: "Tavola",
      nav: ["Menu", "Story", "Gallery"],
      navCta: "Reserve",
      eyebrow: "Italian kitchen · Riyadh",
      title1: "An evening",
      title2: "worth staying for.",
      body: "Seasonal plates, low light, and a room made for lingering.",
      cta: "Reserve a table",
      cta2: "View the menu",
      dish: "Truffle tortellini",
      price: "140 SAR",
      footer: ["Open daily · 6pm — 12am", "4.9 ★ · 1,240 reviews", "Diplomatic Quarter"],
    },
    portfolio: {
      brand: "Noor",
      nav: ["Work", "About", "Contact"],
      badge: "Booking for 2026",
      eyebrow: "Brand design · Jeddah",
      title1: "Brands that",
      title2: "feel like you.",
      body: "Identities, packaging, and quiet visual worlds built to last.",
      works: [
        ["Sukoon Café", "Identity"],
        ["Bayt Olive", "Packaging"],
        ["Diya Gallery", "Art direction"],
      ],
    },
    shop: {
      announce: "Complimentary shipping across the Kingdom over 300 SAR",
      brand: "Maysa",
      nav: ["Collection", "Atelier", "Story"],
      bag: "Bag (2)",
      eyebrow: "Handmade · Riyadh",
      title1: "Objects",
      title2: "made to be kept.",
      body: "Limited jewelry in gold and silver, made slowly.",
      cta: "Shop the collection",
      products: [
        ["Ghazal Ring", "480 SAR", "New"],
        ["Noor Necklace", "620 SAR", ""],
      ],
      footer: ["Handmade end to end", "Only 24 pieces this season"],
    },
    company: {
      brand: "Ufuq",
      nav: ["Services", "Work", "Insights"],
      navCta: "Book a call",
      eyebrow: "Business consulting · Riyadh",
      title1: "Clarity for",
      title2: "ambitious companies.",
      body: "We help leaders turn strategy into measurable growth.",
      cta: "Start a project",
      cta2: "View our work",
      chartTitle: "Revenue growth",
      chartValue: "+38%",
      chartFoot: "Last 6 months",
      stats: [
        ["18", "markets"],
        ["92%", "retention"],
        ["40+", "clients"],
      ],
      clientsLabel: "Trusted by",
      clients: ["Riwag", "Madar", "Nakhil", "Sidra"],
    },
  },
} as const;

const PORTFOLIO_TILES = [
  "bg-[radial-gradient(circle_at_30%_22%,#d9c9a8,#ab9269_52%,#5f4e36)]",
  "bg-[radial-gradient(circle_at_62%_26%,#d8b3a0,#9c6a52_55%,#503126)]",
  "bg-[radial-gradient(circle_at_38%_24%,#bcc7ad,#6f8162_55%,#2e3c30)]",
];

/**
 * Purely decorative, miniature "finished website" illustrations used in
 * marketing and auth screens. They are not generated projects and are hidden
 * from assistive technology. Every measurement uses container query units so
 * the same composition reads well as a large hero and as a small card.
 */
export function SiteMock({
  variant,
  locale = "ar",
  className,
  chrome = true,
}: {
  variant: Variant;
  locale?: Locale;
  className?: string;
  chrome?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      dir={locale === "ar" ? "rtl" : "ltr"}
      className={cn(
        "@container relative flex select-none flex-col overflow-hidden rounded-[inherit] bg-white",
        className,
      )}
    >
      {chrome ? <Chrome /> : null}
      <div className="relative min-h-0 flex-1">
        {variant === "restaurant" ? <Restaurant locale={locale} /> : null}
        {variant === "portfolio" ? <Portfolio locale={locale} /> : null}
        {variant === "shop" ? <Shop locale={locale} /> : null}
        {variant === "company" ? <Company locale={locale} /> : null}
      </div>
    </div>
  );
}

function Chrome() {
  return (
    <div className="flex h-7 shrink-0 items-center gap-1.5 border-b border-black/[0.06] bg-[#f4f1ea] px-3">
      <span className="size-1.5 rounded-full bg-black/15" />
      <span className="size-1.5 rounded-full bg-black/10" />
      <span className="size-1.5 rounded-full bg-black/10" />
      <span className="mx-auto h-2.5 w-24 rounded-full bg-black/[0.045]" />
    </div>
  );
}

function Restaurant({ locale }: { locale: Locale }) {
  const ar = locale === "ar";
  const c = COPY[locale].restaurant;

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-[#14140e] px-[clamp(10px,3.4cqw,38px)] py-[clamp(8px,2.6cqw,28px)] text-[#f4efe1]">
      <div className="pointer-events-none absolute -end-[12%] -top-[35%] size-[70cqw] rounded-full bg-[radial-gradient(circle,rgba(201,243,106,0.18),transparent_62%)]" />

      <header className="relative flex items-center justify-between gap-[3cqw]">
        <span
          className={cn(
            "text-[clamp(10px,2.3cqw,26px)] font-medium leading-none",
            !ar && "font-serif font-normal tracking-[0.22em]",
          )}
        >
          {c.brand}
        </span>
        <nav
          className={cn(
            "flex items-center gap-[clamp(6px,2.2cqw,24px)] text-white/55",
            NAV,
            !ar && "uppercase tracking-[0.16em]",
          )}
        >
          {c.nav.map((item) => (
            <span key={item}>{item}</span>
          ))}
        </nav>
        <span className="inline-flex items-center rounded-full bg-[#c9f36a] px-[clamp(5px,1.6cqw,18px)] py-[clamp(2px,0.7cqw,8px)] text-[clamp(4px,1.05cqw,12px)] font-medium leading-none text-[#182105]">
          {c.navCta}
        </span>
      </header>

      <div className="relative mt-[clamp(8px,2.4cqw,26px)] flex flex-1 items-center">
        <div className="grid w-full grid-cols-[1.08fr_0.92fr] items-center gap-[clamp(10px,3cqw,36px)]">
          <div className="min-w-0">
            <p className={cn(EYEBROW, "text-[#c9f36a]", !ar && "uppercase tracking-[0.24em]")}>
              {c.eyebrow}
            </p>
            <p
              className={cn(
                "mt-[clamp(3px,1cqw,10px)] text-[#f7f3e8]",
                HEADLINE,
                "leading-[1.08]",
                ar ? "font-medium" : "font-serif font-normal tracking-[-0.03em]",
              )}
            >
              {c.title1}
              <br />
              <span className="text-[#c9f36a]">{c.title2}</span>
            </p>
            <p className={cn("mt-[clamp(4px,1.2cqw,12px)] max-w-[32ch] text-white/55", BODY, "leading-[1.75]")}>
              {c.body}
            </p>
            <div className="mt-[clamp(6px,1.8cqw,18px)] flex flex-wrap items-center gap-[clamp(4px,1.2cqw,12px)]">
              <span className="inline-flex items-center rounded-full bg-[#c9f36a] px-[clamp(6px,1.8cqw,20px)] py-[clamp(3px,0.8cqw,9px)] text-[clamp(4px,1.05cqw,12px)] font-medium leading-none text-[#182105]">
                {c.cta}
              </span>
              <span className="inline-flex items-center rounded-full border border-white/20 px-[clamp(6px,1.8cqw,20px)] py-[clamp(3px,0.8cqw,9px)] text-[clamp(4px,1.05cqw,12px)] leading-none text-white/70">
                {c.cta2}
              </span>
            </div>
          </div>

          <div className="relative h-[clamp(100px,31cqw,310px)] w-full overflow-hidden rounded-t-[999px] rounded-b-[clamp(4px,1cqw,12px)] bg-[radial-gradient(circle_at_50%_30%,#3c4029_0%,#202015_58%,#121209_100%)] ring-1 ring-white/10 ring-inset">
            <div className="absolute left-1/2 top-[44%] aspect-square w-[66%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_38%_32%,#f2e8ca,#d3bf8d_42%,#8a7a4d_72%,#2e2c1b_100%)] shadow-[0_1cqw_4cqw_rgba(0,0,0,0.55)]" />
            <div className="absolute left-1/2 top-[44%] aspect-square w-[40%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_42%_36%,#d9f89a,#9ec452_52%,#4d5c26_100%)]" />
            <span className="absolute left-[21%] top-[28%] aspect-square w-[6%] rounded-full bg-[#c9f36a]/70" />
            <span className="absolute end-[19%] top-[57%] aspect-square w-[5%] rounded-full bg-[#e8c98a]/65" />
            <div className="absolute inset-x-[7%] bottom-[6%] flex items-center justify-between gap-2 rounded-[clamp(3px,0.8cqw,10px)] bg-black/45 px-[4%] py-[2.4%] backdrop-blur-[2px]">
              <span className="text-[clamp(4px,0.95cqw,11px)] text-white/85">{c.dish}</span>
              <span className="text-[clamp(4px,0.95cqw,11px)] text-[#c9f36a]">{c.price}</span>
            </div>
          </div>
        </div>
      </div>

      <footer className="relative mt-[clamp(6px,1.8cqw,16px)] flex items-center justify-between gap-[2cqw] border-t border-white/10 pt-[clamp(5px,1.5cqw,14px)] text-[clamp(3.5px,0.9cqw,10px)] text-white/45">
        {c.footer.map((line) => (
          <span key={line} className="truncate">
            {line}
          </span>
        ))}
      </footer>
    </div>
  );
}

function Portfolio({ locale }: { locale: Locale }) {
  const ar = locale === "ar";
  const c = COPY[locale].portfolio;

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#efe9dc] px-[clamp(10px,3.6cqw,40px)] py-[clamp(8px,2.8cqw,30px)] text-[#23221b]">
      <header className="flex items-center justify-between gap-[3cqw]">
        <span
          className={cn(
            "text-[clamp(11px,2.4cqw,28px)] leading-none",
            ar ? "font-medium" : "font-serif italic",
          )}
        >
          {c.brand}
        </span>
        <nav
          className={cn(
            "flex items-center gap-[clamp(6px,2.4cqw,26px)] text-[#23221b]/55",
            NAV,
            !ar && "uppercase tracking-[0.14em]",
          )}
        >
          {c.nav.map((item) => (
            <span key={item}>{item}</span>
          ))}
        </nav>
        <span className="inline-flex items-center gap-[0.5em] rounded-full border border-[#23221b]/15 px-[clamp(5px,1.4cqw,15px)] py-[clamp(2px,0.55cqw,7px)] text-[clamp(3.5px,0.88cqw,10px)] leading-none text-[#23221b]/60">
          <span className="size-[0.45em] rounded-full bg-[#2f6b45]" />
          {c.badge}
        </span>
      </header>

      <div className="mt-[clamp(8px,2.6cqw,28px)] grid grid-cols-[1.15fr_0.85fr] items-end gap-[clamp(6px,2.4cqw,26px)]">
        <div>
          <p className={cn(EYEBROW, "text-[#8a6f4c]", !ar && "uppercase tracking-[0.22em]")}>
            {c.eyebrow}
          </p>
          <p
            className={cn(
              "mt-[clamp(3px,0.9cqw,9px)]",
              HEADLINE,
              "leading-[1.04]",
              ar ? "font-medium" : "font-serif font-normal tracking-[-0.03em]",
            )}
          >
            {c.title1}
            <br />
            <span className="text-[#8a6f4c]">{c.title2}</span>
          </p>
        </div>
        <p className={cn("border-t border-[#23221b]/15 pt-[clamp(4px,1.2cqw,12px)] text-[#23221b]/55", BODY, "leading-[1.7]")}>
          {c.body}
        </p>
      </div>

      <div className="mt-auto grid grid-cols-3 gap-[clamp(4px,1.3cqw,14px)] pt-[clamp(8px,2.6cqw,28px)]">
        {c.works.map(([title, kind], index) => (
          <div
            key={title}
            className={cn(
              "relative flex h-[clamp(64px,20cqw,205px)] flex-col justify-end overflow-hidden rounded-[clamp(3px,0.8cqw,9px)] p-[clamp(4px,1.1cqw,12px)]",
              PORTFOLIO_TILES[index],
            )}
          >
            <span className="absolute -end-[12%] top-[16%] aspect-square w-[52%] rounded-full border border-white/25" />
            <span className="absolute start-[8%] top-[9%] text-[clamp(3.5px,0.9cqw,10px)] text-white/45">
              0{index + 1}
            </span>
            <div className="absolute inset-0 bg-[linear-gradient(to_top,rgba(20,18,13,0.6),transparent_58%)]" />
            <div className="relative">
              <p className="text-[clamp(4.5px,1.1cqw,13px)] font-medium leading-tight text-white">
                {title}
              </p>
              <p className="mt-[0.15em] text-[clamp(3px,0.8cqw,9px)] text-white/65">{kind}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Shop({ locale }: { locale: Locale }) {
  const ar = locale === "ar";
  const c = COPY[locale].shop;

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#481620] text-[#f7ead6]">
      <div className="flex items-center justify-center bg-[#5d1e29] px-4 py-[clamp(2px,0.7cqw,8px)] text-center text-[clamp(3.5px,0.82cqw,9px)] leading-none text-[#e8c98a]">
        {c.announce}
      </div>

      <div className="flex min-h-0 flex-1 flex-col px-[clamp(10px,3.4cqw,38px)] pb-[clamp(7px,2.2cqw,24px)] pt-[clamp(6px,2cqw,22px)]">
        <header className="flex items-center justify-between gap-[3cqw]">
          <span
            className={cn(
              "text-[clamp(10px,2.3cqw,26px)] leading-none",
              ar ? "font-semibold" : "font-serif tracking-[0.2em]",
            )}
          >
            {c.brand}
          </span>
          <nav
            className={cn(
              "flex items-center gap-[clamp(6px,2.2cqw,24px)] text-[#f7ead6]/60",
              NAV,
              !ar && "uppercase tracking-[0.14em]",
            )}
          >
            {c.nav.map((item) => (
              <span key={item}>{item}</span>
            ))}
          </nav>
          <span className="text-[clamp(3.5px,0.9cqw,10px)] leading-none text-[#f7ead6]/65">
            {c.bag}
          </span>
        </header>

        <div className="mt-[clamp(7px,2.2cqw,24px)] grid flex-1 grid-cols-[0.92fr_1.08fr] items-center gap-[clamp(8px,2.6cqw,30px)]">
          <div className="min-w-0">
            <p className={cn(EYEBROW, "text-[#e8c98a]", !ar && "uppercase tracking-[0.22em]")}>
              {c.eyebrow}
            </p>
            <p
              className={cn(
                "mt-[clamp(3px,0.9cqw,9px)]",
                HEADLINE,
                "leading-[1.06]",
                ar ? "font-medium" : "font-serif font-normal tracking-[-0.03em]",
              )}
            >
              {c.title1}
              <br />
              <span className="text-[#e8c98a]">{c.title2}</span>
            </p>
            <p className={cn("mt-[clamp(4px,1.2cqw,12px)] text-[#f7ead6]/55", BODY, "leading-[1.7]")}>
              {c.body}
            </p>
            <span className="mt-[clamp(6px,1.8cqw,18px)] inline-flex items-center rounded-full bg-[#e8c98a] px-[clamp(6px,1.8cqw,20px)] py-[clamp(3px,0.8cqw,9px)] text-[clamp(4px,1.05cqw,12px)] font-medium leading-none text-[#481620]">
              {c.cta}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-[clamp(4px,1.2cqw,13px)]">
            {c.products.map(([name, price, tag], index) => (
              <div key={name} className="min-w-0">
                <div className="relative h-[clamp(62px,21cqw,215px)] overflow-hidden rounded-[clamp(2px,0.5cqw,6px)] bg-[radial-gradient(circle_at_50%_38%,#7a2a36,#3f1119_78%)]">
                  {index === 0 ? (
                    <>
                      <span className="absolute left-1/2 top-1/2 aspect-square w-[54%] -translate-x-1/2 -translate-y-1/2 rounded-full border-[clamp(1.5px,0.45cqw,5px)] border-[#e8c98a]/85 shadow-[0_0_2cqw_rgba(0,0,0,0.45)]" />
                      <span className="absolute left-1/2 top-[13%] aspect-square w-[12%] -translate-x-1/2 rotate-45 rounded-[18%] bg-[#f6e3b4]" />
                    </>
                  ) : (
                    <>
                      <span className="absolute left-1/2 top-[16%] h-[38%] w-[64%] -translate-x-1/2 rounded-b-full border-[clamp(1px,0.35cqw,4px)] border-t-0 border-[#e8c98a]/80" />
                      <span className="absolute left-1/2 top-[57%] aspect-square w-[12%] -translate-x-1/2 rounded-full bg-[#f6e3b4]" />
                    </>
                  )}
                  {tag ? (
                    <span className="absolute start-[6%] top-[6%] rounded-full bg-[#e8c98a] px-[0.7em] py-[0.25em] text-[clamp(3px,0.7cqw,8px)] font-medium leading-none text-[#481620]">
                      {tag}
                    </span>
                  ) : null}
                </div>
                <div className="mt-[clamp(2px,0.6cqw,6px)] flex items-baseline justify-between gap-1">
                  <span className="truncate text-[clamp(3.5px,0.92cqw,11px)] text-[#f7ead6]/85">
                    {name}
                  </span>
                  <span className="shrink-0 text-[clamp(3px,0.82cqw,10px)] text-[#e8c98a]">
                    {price}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-[clamp(6px,1.8cqw,18px)] flex items-center justify-between gap-2 border-t border-[#f7ead6]/15 pt-[clamp(4px,1.2cqw,12px)] text-[clamp(3.5px,0.85cqw,10px)] text-[#f7ead6]/45">
          {c.footer.map((line) => (
            <span key={line} className="truncate">
              {line}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function Company({ locale }: { locale: Locale }) {
  const ar = locale === "ar";
  const c = COPY[locale].company;

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#f3f1e8] px-[clamp(10px,3.6cqw,40px)] py-[clamp(8px,2.8cqw,30px)] text-[#18201c]">
      <header className="flex items-center justify-between gap-[3cqw]">
        <span className="flex items-center gap-[0.5em] text-[clamp(9px,2cqw,22px)] font-semibold leading-none">
          <span className="grid aspect-square w-[1.35em] place-items-center rounded-[0.28em] bg-[#18201c]">
            <span className="h-[0.14em] w-[0.6em] rounded-full bg-[#c9f36a]" />
          </span>
          {c.brand}
        </span>
        <nav
          className={cn(
            "flex items-center gap-[clamp(6px,2.2cqw,24px)] text-[#18201c]/50",
            NAV,
            !ar && "uppercase tracking-[0.14em]",
          )}
        >
          {c.nav.map((item) => (
            <span key={item}>{item}</span>
          ))}
        </nav>
        <span className="inline-flex items-center rounded-full bg-[#18201c] px-[clamp(5px,1.6cqw,18px)] py-[clamp(2px,0.7cqw,8px)] text-[clamp(4px,1.05cqw,12px)] font-medium leading-none text-[#f3f1e8]">
          {c.navCta}
        </span>
      </header>

      <div className="mt-[clamp(6px,2cqw,22px)] grid flex-1 grid-cols-[1.18fr_0.82fr] items-center gap-[clamp(8px,2.8cqw,32px)]">
        <div className="min-w-0">
          <p className={cn(EYEBROW, "text-[#2f6b45]", !ar && "uppercase tracking-[0.22em]")}>
            {c.eyebrow}
          </p>
          <p
            className={cn(
              "mt-[clamp(3px,0.9cqw,9px)]",
              HEADLINE,
              "leading-[1.04]",
              ar ? "font-medium" : "font-serif font-normal tracking-[-0.03em]",
            )}
          >
            {c.title1}
            <br />
            <span className="text-[#2f6b45]">{c.title2}</span>
          </p>
          <p className={cn("mt-[clamp(4px,1.2cqw,12px)] max-w-[34ch] text-[#18201c]/55", BODY, "leading-[1.7]")}>
            {c.body}
          </p>
          <div className="mt-[clamp(6px,1.8cqw,18px)] flex flex-wrap items-center gap-[clamp(4px,1.2cqw,12px)]">
            <span className="inline-flex items-center rounded-[clamp(2px,0.5cqw,7px)] bg-[#18201c] px-[clamp(6px,1.8cqw,20px)] py-[clamp(3px,0.8cqw,9px)] text-[clamp(4px,1.05cqw,12px)] font-medium leading-none text-[#f3f1e8]">
              {c.cta}
            </span>
            <span className="inline-flex items-center border-b border-[#18201c]/25 pb-[0.15em] text-[clamp(4px,1.05cqw,12px)] leading-none text-[#18201c]/65">
              {c.cta2}
            </span>
          </div>
        </div>

        <div className="rounded-[clamp(4px,1.1cqw,13px)] border border-[#18201c]/10 bg-white p-[clamp(5px,1.5cqw,16px)] shadow-[0_1cqw_3cqw_-1cqw_rgba(24,32,28,0.22)]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[clamp(3.5px,0.82cqw,10px)] leading-none text-[#18201c]/45">
                {c.chartTitle}
              </p>
              <p className="mt-[0.35em] text-[clamp(8px,1.8cqw,20px)] font-medium leading-none">
                {c.chartValue}
              </p>
            </div>
            <span className="rounded-full bg-[#eef9ce] px-[0.7em] py-[0.25em] text-[clamp(3px,0.7cqw,8px)] leading-none text-[#2f6b45]">
              ↑
            </span>
          </div>
          <div className="mt-[clamp(4px,1.2cqw,12px)] flex h-[clamp(28px,7.5cqw,74px)] items-end gap-[clamp(2px,0.55cqw,6px)]">
            {[34, 48, 42, 62, 74, 92].map((height, index) => (
              <span
                key={height}
                className={cn(
                  "w-full rounded-t-[2px]",
                  index === 5 ? "bg-[#2f6b45]" : "bg-[#18201c]/12",
                )}
                style={{ height: `${height}%` }}
              />
            ))}
          </div>
          <p className="mt-[clamp(3px,0.8cqw,8px)] border-t border-[#18201c]/10 pt-[clamp(2px,0.6cqw,6px)] text-[clamp(3px,0.72cqw,8px)] leading-none text-[#18201c]/35">
            {c.chartFoot}
          </p>
        </div>
      </div>

      <footer className="mt-[clamp(6px,1.8cqw,18px)]">
        <div className="grid grid-cols-3 gap-[clamp(4px,1.4cqw,14px)] border-t border-[#18201c]/12 pt-[clamp(4px,1.2cqw,12px)]">
          {c.stats.map(([value, label]) => (
            <div key={label}>
              <p className="text-[clamp(6px,1.5cqw,17px)] font-medium leading-none">{value}</p>
              <p
                className={cn(
                  "mt-[0.35em] text-[clamp(3px,0.75cqw,9px)] leading-none text-[#18201c]/45",
                  !ar && "uppercase tracking-[0.12em]",
                )}
              >
                {label}
              </p>
            </div>
          ))}
        </div>
        <div className="mt-[clamp(3px,0.9cqw,9px)] flex items-center justify-between gap-[2cqw] text-[clamp(3px,0.75cqw,9px)] text-[#18201c]/35">
          <span className="shrink-0">{c.clientsLabel}</span>
          <div className="flex items-center gap-[clamp(4px,1.6cqw,18px)]">
            {c.clients.map((client) => (
              <span key={client} className="text-[clamp(4px,1.05cqw,13px)] font-medium text-[#18201c]/40">
                {client}
              </span>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}

