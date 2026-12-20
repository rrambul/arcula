"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { SettingsSection } from "../lib/settings-sections";

/**
 * Jump nav: links to each section and highlights the one being read. A list in
 * the left column on desktop; below lg a row of chips that sticks to the top
 * of the page, like the dashboard's month bar, and scrolls sideways.
 */
export function SettingsNav({ sections }: { sections: SettingsSection[] }) {
  const t = useTranslations("settings");
  const [active, setActive] = useState("profile");
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    // A callback only reports sections whose visibility *changed*, so keep the
    // full picture here and highlight the first section still in the top band.
    const inView = new Map<string, boolean>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) inView.set(entry.target.id, entry.isIntersecting);
        const topMost = sections.find((section) => inView.get(section.id));
        if (topMost) setActive(topMost.id);
      },
      { rootMargin: "0px 0px -60% 0px" },
    );
    for (const section of sections) {
      const el = document.getElementById(section.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [sections]);

  useEffect(() => {
    // Keep the current chip in view in the sideways row; a no-op on the desktop list.
    const list = listRef.current;
    if (!list || list.scrollWidth <= list.clientWidth) return;
    const chip = list.querySelector<HTMLElement>(`[data-section="${active}"]`);
    if (!chip) return;
    const left = chip.offsetLeft - (list.clientWidth - chip.offsetWidth) / 2;
    list.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
  }, [active]);

  return (
    <nav
      aria-label={t("title")}
      className="sticky -top-14 z-20 -mx-4 min-w-0 border-b border-border/60 bg-background/95 py-2 backdrop-blur-md md:-top-6 md:-mx-6 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:py-0 lg:backdrop-blur-none"
    >
      <ul
        ref={listRef}
        className="flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:px-6 lg:sticky lg:top-0 lg:block lg:space-y-1 lg:overflow-visible lg:px-0"
      >
        {sections.map(({ id, labelKey, icon: SectionIcon }) => (
          <li key={id} className="shrink-0">
            <a
              href={`#${id}`}
              data-section={id}
              onClick={() => setActive(id)}
              aria-current={active === id ? "true" : undefined}
              className={cn(
                "flex min-h-9 items-center gap-2.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:rounded-md lg:border-0 lg:py-2",
                active === id
                  ? "border-primary/30 bg-primary/10 font-medium text-primary lg:bg-muted lg:text-foreground"
                  : "border-border text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              )}
            >
              <SectionIcon
                aria-hidden
                className="hidden h-4 w-4 shrink-0 lg:block"
                stroke={active === id ? 2.5 : 2}
              />
              {t(labelKey)}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
