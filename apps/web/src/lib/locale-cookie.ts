import type { Locale } from "@/i18n/config";

/**
 * Saves the language choice. `src/i18n/request.ts` reads this cookie before
 * Accept-Language, so the next server render uses it.
 */
export function setLocaleCookie(locale: Locale): void {
  document.cookie = `locale=${locale};path=/;max-age=31536000`;
}
