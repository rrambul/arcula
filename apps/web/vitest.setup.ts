import "@testing-library/jest-dom";
import type { ReactNode } from "react";
import { expect, afterEach, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import * as matchers from "@testing-library/jest-dom/matchers";

expect.extend(matchers);

afterEach(() => {
  cleanup();
});

// jsdom has no layout, so no scrollIntoView; the sidebar scrolls the current page into view.
if (typeof Element.prototype.scrollIntoView !== "function") {
  Element.prototype.scrollIntoView = () => {};
}

// Every zustand store resets to its initial state after each test (see __mocks__/zustand.ts).
vi.mock("zustand");

vi.mock("next-themes", () => ({
  useTheme: vi.fn(() => ({
    resolvedTheme: "light",
    setTheme: vi.fn(),
    theme: "light",
    themes: ["light", "dark"],
    systemTheme: "light",
    forcedTheme: undefined,
  })),
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: vi.fn(() => false),
}));

vi.mock("next-intl", async () => {
  const messages: Record<string, unknown> = (await import("./messages/en.json")).default;
  const React = await import("react");
  const resolvePath = (root: unknown, path: string) =>
    path
      .split(".")
      .reduce<unknown>(
        (acc, part) =>
          acc && typeof acc === "object" ? (acc as Record<string, unknown>)[part] : undefined,
        root,
      );
  const useTranslations = (namespace: string) => {
    // Namespaces may be dotted too (e.g. "chat.history"), like real next-intl.
    const ns = (resolvePath(messages, namespace) as Record<string, unknown>) ?? {};
    const t = (key: string, params?: Record<string, unknown>) => {
      // Resolve dotted paths (e.g. "rating.excellent") like real next-intl.
      const resolved = key
        .split(".")
        .reduce<unknown>(
          (acc, part) =>
            acc && typeof acc === "object" ? (acc as Record<string, unknown>)[part] : undefined,
          ns,
        );
      let value = typeof resolved === "string" ? resolved : key;
      if (params) {
        // ICU plural: {var, plural, =0 {...} one {...} other {...}} (=0 optional; # = the number)
        value = value.replace(
          /\{(\w+),\s*plural,\s*(?:=0\s*\{([^{}]*)\}\s*)?one\s*\{([^{}]*)\}\s*other\s*\{([^{}]*)\}\}/g,
          (_m, v, zero: string | undefined, one, other) => {
            const n = Number(params[v]);
            const branch = n === 0 && zero !== undefined ? zero : n === 1 ? one : other;
            return branch.replace(/#/g, String(n));
          },
        );
        value = Object.entries(params).reduce(
          (str, [k, v]) => str.split(`{${k}}`).join(String(v)),
          value,
        );
      }
      return value;
    };
    // `t.rich`: each <tag>chunks</tag> in the message goes through the function of that name.
    const rich = (key: string, values: Record<string, unknown> = {}) => {
      const text = t(key, values);
      const parts: ReactNode[] = [];
      let last = 0;
      for (const match of text.matchAll(/<(\w+)>(.*?)<\/\1>/g)) {
        const [whole, tag = "", chunks = ""] = match;
        parts.push(text.slice(last, match.index));
        const render = values[tag];
        parts.push(
          React.createElement(
            React.Fragment,
            { key: parts.length },
            typeof render === "function" ? (render as (c: string) => ReactNode)(chunks) : chunks,
          ),
        );
        last = match.index + whole.length;
      }
      parts.push(text.slice(last));
      return parts;
    };
    // `t.has`: whether the namespace defines the key, like real next-intl.
    const has = (key: string) =>
      typeof key
        .split(".")
        .reduce<unknown>(
          (acc, part) =>
            acc && typeof acc === "object" ? (acc as Record<string, unknown>)[part] : undefined,
          ns,
        ) === "string";
    return Object.assign(t, { rich, has });
  };
  return {
    useTranslations,
    useLocale: vi.fn(() => "en"),
    // Formats like real next-intl does for the "en" locale above.
    useFormatter: () => ({
      number: (value: number, options?: Intl.NumberFormatOptions) =>
        new Intl.NumberFormat("en", options).format(value),
      dateTime: (value: Date, options?: Intl.DateTimeFormatOptions) =>
        new Intl.DateTimeFormat("en", options).format(value),
    }),
    useMessages: vi.fn(() => messages),
    NextIntlClientProvider: ({ children }: { children: React.ReactNode }) => children,
  };
});

// Coachmark tour: globally stub useTour so components that consume it (the guide
// dialog, deep-link, help-button) render outside a real TourProvider. Tests that
// need to assert on tour controls override useTour via vi.mocked(); tests of the
// provider/overlay/auto-start themselves vi.unmock this module.
vi.mock("@/features/guides/tour/tour-provider", async () => {
  const React = await import("react");
  return {
    TourProvider: ({ children }: { children: React.ReactNode }) =>
      React.createElement(React.Fragment, null, children),
    useTour: vi.fn(() => ({
      startTour: vi.fn(),
      next: vi.fn(),
      back: vi.fn(),
      end: vi.fn(),
      activeTourId: null,
      stepIndex: 0,
      isActive: false,
    })),
  };
});

vi.mock("@/lib/supabase/client", () => ({
  createClient: vi.fn(() => ({
    auth: {
      getSession: vi.fn().mockResolvedValue({
        data: { session: null },
        error: null,
      }),
      getUser: vi.fn().mockResolvedValue({
        data: { user: null },
        error: null,
      }),
      signOut: vi.fn().mockResolvedValue({}),
    },
  })),
}));
