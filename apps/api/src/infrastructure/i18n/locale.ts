import type { AppLocale } from "../../shared/domain/locale";

export const DEFAULT_LOCALE: AppLocale = "pt-BR";

/**
 * Collapses whatever arrives in `?locale=` into one of the two locales the
 * prompts are written for. Anything that is not clearly English falls back to
 * pt-BR, so a malformed or hostile value can never reach a prompt verbatim.
 */
export function normalizeLocale(raw: unknown): AppLocale {
  if (typeof raw !== "string") return DEFAULT_LOCALE;
  const value = raw.trim().toLowerCase();
  if (value === "en" || value.startsWith("en-") || value.startsWith("en_")) return "en";
  return DEFAULT_LOCALE;
}

/**
 * True unless the locale is English. pt-BR is the product's default locale,
 * so a missing or unknown one is Portuguese — the same answer normalizeLocale
 * gives, so a prompt and the category it names never disagree on the language.
 */
export function isPortuguese(locale: string | undefined): boolean {
  return normalizeLocale(locale) === "pt-BR";
}

/**
 * The language a prompt tells the model to write in. Prompts are written in
 * English, so the language is named in English too.
 */
export function languageName(locale: string | undefined): string {
  return isPortuguese(locale) ? "Brazilian Portuguese" : "English";
}
