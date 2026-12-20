"use client";

import { useTranslations } from "next-intl";
import { IconArrowLeft } from "@tabler/icons-react";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { LEGAL_CONTACT, type LegalDoc } from "../content";
import { legalSectionId, splitOnEmail } from "../lib/legal-text";

const FOOTER_LINK = "transition-colors hover:text-foreground";

/**
 * A legal document (privacy policy, terms). The page scrolls the document, not
 * an inner box (`lib/route-shell.ts`), so every link out of it is a plain `<a>`,
 * never `next/link`: a client-side navigation would keep this page's `<body>`
 * class, and the landing page would not scroll after "Back to home".
 */
export function LegalPage({ doc }: { doc: LegalDoc }) {
  const t = useTranslations("legal");

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-3.5">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full page load, not next/link: the landing at "/" needs the root layout to re-run (route-shell.ts rule 2) */}
          <a href="/">
            <Logo />
          </a>
          <ThemeToggle collapsed />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-12 sm:py-16">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full page load, not next/link (route-shell.ts rule 2) */}
        <a
          href="/"
          className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <IconArrowLeft className="h-4 w-4" stroke={2.5} />
          {t("backHome")}
        </a>

        <h1 className="font-display text-4xl font-semibold tracking-tight">{doc.title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{doc.updated}</p>
        <p className="mt-6 max-w-[68ch] leading-relaxed text-muted-foreground">{doc.intro}</p>

        <nav aria-labelledby="legal-contents" className="mt-10 rounded-xl border border-border p-5">
          <h2 id="legal-contents" className="text-sm font-semibold">
            {t("contents")}
          </h2>
          <ol className="mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
            {doc.sections.map((section, i) => (
              <li key={section.title}>
                <a
                  href={`#${legalSectionId(i)}`}
                  className="text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                >
                  {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="mt-12 space-y-10">
          {doc.sections.map((section, i) => (
            <section
              key={section.title}
              id={legalSectionId(i)}
              aria-labelledby={`${legalSectionId(i)}-title`}
              className="scroll-mt-24"
            >
              <h2
                id={`${legalSectionId(i)}-title`}
                className="font-display text-xl font-semibold tracking-tight"
              >
                {section.title}
              </h2>
              <div className="mt-3 space-y-3">
                {section.body.map((paragraph, j) => (
                  <p key={j} className="max-w-[68ch] leading-relaxed text-muted-foreground">
                    {splitOnEmail(paragraph, LEGAL_CONTACT).map((part, k) =>
                      part.kind === "email" ? (
                        <a
                          key={k}
                          href={`mailto:${part.email}`}
                          className="font-medium text-foreground underline underline-offset-2 hover:text-primary"
                        >
                          {part.email}
                        </a>
                      ) : (
                        part.text
                      ),
                    )}
                  </p>
                ))}
              </div>
            </section>
          ))}
        </div>

        <footer className="mt-16 flex flex-wrap gap-x-5 gap-y-2 border-t border-border pt-6 text-sm text-muted-foreground">
          <a href="/privacy" className={FOOTER_LINK}>
            {t("privacy")}
          </a>
          <a href="/terms" className={FOOTER_LINK}>
            {t("terms")}
          </a>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full page load, not next/link (route-shell.ts rule 2) */}
          <a href="/" className={FOOTER_LINK}>
            {t("home")}
          </a>
        </footer>
      </main>
    </div>
  );
}
