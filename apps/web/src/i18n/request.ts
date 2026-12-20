import type { AbstractIntlMessages } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { cookies, headers } from "next/headers";
import { locales, defaultLocale, type Locale } from "./config";

function parseAcceptLanguage(header: string): Locale | null {
  const preferred = header
    .split(",")
    .map((part) => (part.split(";")[0] ?? "").trim().toLowerCase());

  for (const lang of preferred) {
    if (lang === "pt-br" || lang === "pt") return "pt-BR";
    if (lang === "en" || lang.startsWith("en-")) return "en";
  }
  return null;
}

export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get("locale")?.value;

  let locale: Locale = defaultLocale;

  if (cookieLocale && locales.includes(cookieLocale as Locale)) {
    locale = cookieLocale as Locale;
  } else {
    const headerStore = await headers();
    const acceptLang = headerStore.get("accept-language");
    if (acceptLang) {
      locale = parseAcceptLanguage(acceptLang) ?? defaultLocale;
    }
  }

  const catalog = (await import(`../../messages/${locale}.json`)) as {
    default: AbstractIntlMessages;
  };
  return { locale, messages: catalog.default };
});
