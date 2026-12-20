export const locales = ["en", "pt-BR"] as const;
export type Locale = (typeof locales)[number];
// Brazil-first: visitors and crawlers with no language preference get pt-BR.
// English browsers are still served English via Accept-Language negotiation.
export const defaultLocale: Locale = "pt-BR";
