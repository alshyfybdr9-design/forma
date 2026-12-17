export type Locale = "ar" | "en";

export const LOCALE_COOKIE = "forma-locale";
export const DEFAULT_LOCALE: Locale = "ar";

export function isLocale(value: string | undefined | null): value is Locale {
  return value === "ar" || value === "en";
}

export function dirForLocale(locale: Locale): "rtl" | "ltr" {
  return locale === "ar" ? "rtl" : "ltr";
}

export function htmlLang(locale: Locale): string {
  return locale === "ar" ? "ar" : "en";
}

export function dateLocale(locale: Locale): string {
  return locale === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-US";
}
