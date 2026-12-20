import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Manrope } from "next/font/google";
import "@/styles/globals.css";
import { QueryProvider } from "@/components/providers/query-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { SessionCleanupProvider } from "@/components/providers/session-cleanup-provider";
import { Toaster } from "@/components/ui/sonner";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap" });
const manrope = Manrope({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display",
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("metadata");
  return {
    applicationName: "Arcula",
    title: {
      default: t("appTitle"),
      template: "%s · Arcula",
    },
    description: t("appDescription"),
    // Installed on iOS, run full screen like an app.
    appleWebApp: { capable: true, title: "Arcula", statusBarStyle: "default" },
    // A private install: nothing on it belongs in a search engine.
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = {
  themeColor: "#047857",
  // Lets the layout reach the screen edges on notched phones; the bottom nav
  // and the floating notices pad themselves with env(safe-area-inset-*).
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={locale} suppressHydrationWarning>
      <body className={`${jakarta.className} ${manrope.variable}`}>
        <NextIntlClientProvider messages={messages}>
          <ThemeProvider>
            <QueryProvider>
              <SessionCleanupProvider>{children}</SessionCleanupProvider>
            </QueryProvider>
            <Toaster />
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
