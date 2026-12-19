import type { Metadata, Viewport } from "next";
import {
  Alexandria,
  Rubik,
} from "next/font/google";
import { Providers } from "@/components/providers";
import { getAppUrl } from "@/lib/env";
import { getDictionary, getLocale } from "@/lib/i18n";
import { dirForLocale, htmlLang } from "@/lib/i18n/config";
import "./globals.css";

const rubik = Rubik({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-rubik",
  display: "swap",
});

const alexandria = Alexandria({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-alexandria",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#f7f6ff",
  width: "device-width",
  initialScale: 1,
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const appUrl = getAppUrl();
  return {
    metadataBase: new URL(appUrl),
    title: {
      default: dict.meta.title,
      template: "%s — FORMA",
    },
    description: dict.meta.description,
    applicationName: "FORMA",
    openGraph: {
      title: dict.meta.title,
      description: dict.meta.description,
      siteName: "FORMA",
      locale: locale === "ar" ? "ar_SA" : "en_US",
      type: "website",
      url: appUrl,
    },
    twitter: {
      card: "summary_large_image",
      title: dict.meta.title,
      description: dict.meta.description,
    },
    robots: { index: true, follow: true },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  return (
    <html
      lang={htmlLang(locale)}
      dir={dirForLocale(locale)}
      data-scroll-behavior="smooth"
      className={`${rubik.variable} ${alexandria.variable}`}
    >
      <body className="min-h-dvh antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
