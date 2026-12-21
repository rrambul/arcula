import type { MetadataRoute } from "next";
import { getTranslations } from "next-intl/server";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const t = await getTranslations("pwa");
  return {
    name: "Arcula",
    short_name: "Arcula",
    description: t("manifestDescription"),
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f7f6f3",
    theme_color: "#15171c",
    categories: ["finance", "productivity"],
    // Long-press the home-screen icon (Android) for these.
    shortcuts: [
      {
        name: t("shortcutAdd"),
        short_name: t("shortcutAddShort"),
        url: "/transactions?new=1",
        icons: [{ src: "/pwa-icon/192", sizes: "192x192", type: "image/png" }],
      },
      {
        name: t("shortcutTransactions"),
        url: "/transactions",
        icons: [{ src: "/pwa-icon/192", sizes: "192x192", type: "image/png" }],
      },
    ],
    icons: [
      { src: "/pwa-icon/192", type: "image/png", sizes: "192x192", purpose: "any" },
      { src: "/pwa-icon/512", type: "image/png", sizes: "512x512", purpose: "any" },
      { src: "/pwa-icon/512", type: "image/png", sizes: "512x512", purpose: "maskable" },
      { src: "/pwa-icon/monochrome", type: "image/png", sizes: "512x512", purpose: "monochrome" },
    ],
  };
}
