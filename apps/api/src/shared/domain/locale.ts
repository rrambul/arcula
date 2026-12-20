/**
 * The two languages the app writes in. A domain concept (a Drive connection
 * remembers the language of its sheet labels), so it lives here and not in
 * infrastructure/i18n, which holds the parsing and prompt helpers.
 */
export type AppLocale = "pt-BR" | "en";
