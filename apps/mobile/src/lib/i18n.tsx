import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { en, type MessageKey } from "./messages/en";
import { pt } from "./messages/pt";

export type { MessageKey } from "./messages/en";

export type Locale = "en" | "pt";

const STORAGE_KEY = "arcula.locale";

/**
 * Flat translation catalog keyed by `namespace.key`. English is the source of
 * truth and the fallback; Portuguese targets the Brazilian market. Existing
 * screens still use English literals — new screens read through `t()` so the
 * app can be localized incrementally without a big-bang refactor.
 */
export const messages: Record<Locale, Record<MessageKey, string>> = { en, pt };

interface I18nValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
}

const I18nContext = createContext<I18nValue>({ locale: "en", setLocale: () => undefined });

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");

  useEffect(() => {
    void AsyncStorage.getItem(STORAGE_KEY).then((stored) => {
      if (stored === "en" || stored === "pt") setLocaleState(stored);
    });
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    void AsyncStorage.setItem(STORAGE_KEY, next);
  }, []);

  const value = useMemo(() => ({ locale, setLocale }), [locale, setLocale]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useLocale(): I18nValue {
  return useContext(I18nContext);
}

/** Interpolates `{name}` placeholders from `vars`. */
function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`));
}

/** The `t(key, vars?)` function `useTranslations()` returns, for helpers that take one. */
export type Translator = (key: MessageKey, vars?: Record<string, string | number>) => string;

/** Returns a `t(key, vars?)` translator bound to the active locale. */
export function useTranslations(): Translator {
  const { locale } = useContext(I18nContext);
  return useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) => {
      // A key can reach here from outside the catalog (an id built at run time):
      // it falls back to English, then to the key itself.
      const table: Partial<Record<string, string>> = messages[locale];
      const english: Partial<Record<string, string>> = messages.en;
      const value = table[key] ?? english[key] ?? key;
      return interpolate(value, vars);
    },
    [locale],
  );
}
