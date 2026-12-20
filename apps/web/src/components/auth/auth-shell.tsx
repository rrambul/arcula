"use client";

import { useEffect, useRef } from "react";
import { Logo } from "@/components/ui/logo";
import { LocaleSwitch } from "@/components/ui/locale-switch";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { AuthBrandPanel } from "./auth-brand-panel";

/**
 * Split-screen auth layout: a branded emerald panel (lg+) beside the form.
 * Pages pass their heading, subtitle, the form (children) and a footer link.
 *
 * `view` names the page's state (form, link sent, link expired…). When it
 * changes, focus moves to the heading, so a screen reader announces the new
 * state instead of losing focus to <body> with the form that was removed.
 */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  view,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  view?: string;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const shownView = useRef(view);

  useEffect(() => {
    if (shownView.current === view) return;
    shownView.current = view;
    headingRef.current?.focus();
  }, [view]);

  return (
    // h-dvh, not h-screen: 100vh ignores the mobile browser bars. The body does
    // not scroll (globals.css), so <main> is the scroll container.
    <div className="grid h-dvh lg:grid-cols-2">
      <AuthBrandPanel />

      <main className="relative flex justify-center overflow-y-auto p-6 sm:p-10">
        {/* my-auto, not items-center on <main>: a column taller than the screen
            (keyboard open, landscape) then scrolls from its top instead of
            being clipped above it. */}
        <div className="my-auto w-full max-w-sm py-12">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full page load, not next/link: the landing at "/" needs the root layout to re-run (route-shell.ts rule 2) */}
          <a href="/" className="mb-8 inline-flex lg:hidden">
            <Logo />
          </a>
          <div className="mb-6">
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="font-display text-3xl font-semibold tracking-tight focus:outline-none"
            >
              {title}
            </h1>
            <p className="mt-1.5 text-muted-foreground">{subtitle}</p>
          </div>
          {children}
          {footer && <div className="mt-6">{footer}</div>}
        </div>

        {/* After the form in the DOM, so the first tab stop is the form, not the controls. */}
        <div className="absolute right-4 top-4 flex items-center gap-1 sm:right-6 sm:top-6">
          <LocaleSwitch />
          <ThemeToggle collapsed />
        </div>
      </main>
    </div>
  );
}
