import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic, Instrument_Serif } from "next/font/google";
import { Providers } from "@/components/providers";
import { getAppUrl } from "@/lib/env";
import { getDictionary, getLocale } from "@/lib/i18n";
import { dirForLocale, htmlLang } from "@/lib/i18n/config";
import "./globals.css";

const plex = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-plex",
  display: "swap",
});

const instrument = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#f5f1e8",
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
      className={`${plex.variable} ${instrument.variable}`}
    >
      <body className="min-h-dvh antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
