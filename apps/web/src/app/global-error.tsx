"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect, useState } from "react";

// global-error replaces the root layout, so the next-intl provider isn't
// available here. Pick copy from the browser language instead (Brazil-first).
const COPY = {
  en: { title: "Something went wrong", retry: "Try again" },
  pt: { title: "Algo deu errado", retry: "Tentar novamente" },
} as const;

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [lang, setLang] = useState<"en" | "pt">("pt");

  useEffect(() => {
    Sentry.captureException(error);
    const nav = typeof navigator !== "undefined" ? navigator.language.toLowerCase() : "";
    setLang(nav.startsWith("pt") ? "pt" : "en");
  }, [error]);

  const copy = COPY[lang];

  return (
    <html lang={lang === "pt" ? "pt-BR" : "en"}>
      <body>
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-4">
          <h2 className="text-2xl font-bold">{copy.title}</h2>
          <p className="text-muted-foreground">{error.message}</p>
          <button
            onClick={reset}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            {copy.retry}
          </button>
        </div>
      </body>
    </html>
  );
}
