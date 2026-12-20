import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Manrope } from "next/font/google";
import "@/styles/globals.css";
import { QueryProvider } from "@/components/providers/query-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { AnalyticsProvider } from "@/components/providers/analytics-provider";
import { SessionCleanupProvider } from "@/components/providers/session-cleanup-provider";
import { Toaster } from "@/components/ui/sonner";
import { CookieConsent } from "@/components/cookie-consent";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { SITE_URL } from "@/lib/site-url";
import { PATHNAME_HEADER, clientMessagesFor, usesDocumentScroll } from "@/lib/route-shell";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap" });
const manrope = Manrope({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display",
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("metadata");
  const locale = await getLocale();
  const isPt = locale === "pt-BR";
  return {
    metadataBase: new URL(SITE_URL),
    applicationName: "Arcula",
    title: {
      default: t("appTitle"),
      template: "%s · Arcula",
    },
    description: t("appDescription"),
    openGraph: {
      type: "website",
      siteName: "Arcula",
      locale: isPt ? "pt_BR" : "en_US",
      alternateLocale: isPt ? ["en_US"] : ["pt_BR"],
    },
    twitter: {
      card: "summary_large_image",
    },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, "max-image-preview": "large" },
    },
  };
}

export const viewport: Viewport = {
  themeColor: "#047857",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();
  const pathname = (await headers()).get(PATHNAME_HEADER);
  // The marketing page scrolls the document; the app shell scrolls its own pane.
  const documentScroll = usesDocumentScroll(pathname);

  return (
    <html
      lang={locale}
      className={documentScroll ? "motion-safe:scroll-smooth" : undefined}
      suppressHydrationWarning
    >
      <body
        className={`${jakarta.className} ${manrope.variable}${documentScroll ? " overflow-auto" : ""}`}
      >
        <NextIntlClientProvider messages={clientMessagesFor(messages, pathname)}>
          <ThemeProvider>
            <QueryProvider>
              <SessionCleanupProvider>
                <AnalyticsProvider>{children}</AnalyticsProvider>
              </SessionCleanupProvider>
            </QueryProvider>
            <Toaster />
            <CookieConsent />
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
