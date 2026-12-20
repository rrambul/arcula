import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";

import { I18nProvider, messages, useLocale, useTranslations, type MessageKey } from "./i18n";

function wrapper({ children }: { children: ReactNode }) {
  return <I18nProvider>{children}</I18nProvider>;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("useTranslations", () => {
  it("returns the English string for a known key", () => {
    const { result } = renderHook(() => useTranslations(), { wrapper });
    expect(result.current("auth.signIn")).toBe("Sign in");
  });

  it("returns the key itself for an unknown key", () => {
    const { result } = renderHook(() => useTranslations(), { wrapper });
    expect(result.current("does.not.exist" as MessageKey)).toBe("does.not.exist");
  });

  it("leaves an unknown key unchanged when vars don't match its placeholders", () => {
    const { result } = renderHook(() => useTranslations(), { wrapper });
    // The unknown key is returned as-is and used as the interpolation template;
    // with no matching placeholder for `n`, the literal `{x}` stays untouched.
    expect(result.current("missing.key {x}" as MessageKey, { n: 5 })).toBe("missing.key {x}");
  });

  it("interpolates placeholder vars into the returned template", () => {
    const { result } = renderHook(() => useTranslations(), { wrapper });
    // An unknown key doubles as its own template, so `{n}` is substituted.
    expect(result.current("hello {n}" as MessageKey, { n: 5 })).toBe("hello 5");
  });
});

describe("useLocale", () => {
  it("switches the active locale so t() returns the Portuguese string", () => {
    const { result, rerender } = renderHook(() => ({ t: useTranslations(), locale: useLocale() }), {
      wrapper,
    });

    expect(result.current.t("auth.signIn")).toBe("Sign in");

    act(() => {
      result.current.locale.setLocale("pt");
    });
    rerender();

    expect(result.current.t("auth.signIn")).toBe("Entrar");
  });
});

describe("catalog", () => {
  it("has a Portuguese string for every English key, and no extras", () => {
    expect(Object.keys(messages.pt).sort()).toEqual(Object.keys(messages.en).sort());
  });
});
