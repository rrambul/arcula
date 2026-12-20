"use client";

import { useTranslations } from "next-intl";

const LINK_CLASS = "font-medium text-foreground underline underline-offset-2 hover:text-primary";

/**
 * The terms and privacy line under the sign-up button. Plain `<a>` links: the
 * legal pages scroll the document, and a client-side navigation would keep this
 * page's `<body>` class, so they would not scroll (lib/route-shell.ts).
 */
export function AuthTermsNotice() {
  const t = useTranslations("auth");
  return (
    <p className="text-center text-sm text-muted-foreground">
      {t.rich("agreeTerms", {
        terms: (chunks) => (
          <a href="/terms" className={LINK_CLASS}>
            {chunks}
          </a>
        ),
        privacy: (chunks) => (
          <a href="/privacy" className={LINK_CLASS}>
            {chunks}
          </a>
        ),
      })}
    </p>
  );
}
