"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useTranslations, useLocale } from "next-intl";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { IconSearch as Search } from "@tabler/icons-react";
import { useCategories } from "@/features/categories";
import { useFunds } from "@/features/funds";
import { useInvestments } from "@/features/investments";
import { useCreditCards } from "@/features/credit-cards";
import { usePurchaseWishlist } from "@/features/purchase-wishlist";
import { GUIDES } from "@/features/guides";

interface SearchResult {
  id: string;
  label: string;
  group: string;
  href: string;
}

function SearchResults({
  query,
  onNavigate,
}: {
  query: string;
  onNavigate: (href: string) => void;
}) {
  const t = useTranslations("nav");
  const tl = useTranslations("learn");
  const tg = useTranslations("guides");
  const locale = useLocale();
  const { data: categories } = useCategories();
  const { data: funds } = useFunds();
  const { data: investments } = useInvestments();
  const { data: creditCards } = useCreditCards();
  const { data: wishlist } = usePurchaseWishlist();

  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return [];
    const out: SearchResult[] = [];
    const add = (
      items: Array<{ id: string; name?: string; title?: string }> | undefined,
      group: string,
      href: string,
    ) => {
      for (const item of items ?? []) {
        const label = item.name ?? item.title ?? "";
        if (label.toLowerCase().includes(term)) {
          out.push({ id: `${group}-${item.id}`, label, group, href });
        }
      }
    };
    add(categories, t("categories"), "/categories");
    add(
      funds?.filter((f) => !f.parentId),
      t("funds"),
      "/funds",
    );
    add(
      investments?.filter((i) => !i.parentId),
      t("investments"),
      "/investments",
    );
    add(creditCards, t("creditCards"), "/credit-cards");
    add(wishlist, t("wishlist"), "/purchase-wishlist");

    // Learn / Help: one entry per feature guide (deep-linking to its page with
    // ?guide=<key>), plus the Help center hub. Matched against the query.
    const learnGroup = tg("learnGroup");
    const isPt = locale.startsWith("pt");
    for (const [key, entry] of Object.entries(GUIDES)) {
      const title = (isPt ? entry.pt : entry.en).title;
      const label = tg("learnEntry", { feature: title });
      if (label.toLowerCase().includes(term) || title.toLowerCase().includes(term)) {
        out.push({
          id: `learn-${key}`,
          label,
          group: learnGroup,
          href: `${entry.route}?guide=${key}`,
        });
      }
    }
    const helpCenter = tl("helpCenter");
    if (helpCenter.toLowerCase().includes(term) || learnGroup.toLowerCase().includes(term)) {
      out.push({ id: "learn-hub", label: helpCenter, group: learnGroup, href: "/learn" });
    }

    return out.slice(0, 40);
  }, [query, categories, funds, investments, creditCards, wishlist, t, tl, tg, locale]);

  const tc = useTranslations("transactions");

  if (!query.trim()) return null;

  if (results.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">{tc("noResults")}</p>;
  }

  // Group results by their group label
  const grouped = results.reduce<Record<string, SearchResult[]>>((acc, r) => {
    (acc[r.group] ??= []).push(r);
    return acc;
  }, {});

  return (
    <div className="max-h-80 space-y-3 overflow-y-auto">
      {Object.entries(grouped).map(([group, items]) => (
        <div key={group}>
          <p className="mb-1 px-1 text-xs font-medium uppercase text-muted-foreground">{group}</p>
          {items.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => onNavigate(r.href)}
              className="flex w-full items-center rounded-md px-2 py-2 text-left text-sm hover:bg-accent"
            >
              {r.label}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

export function GlobalSearch() {
  const router = useRouter();
  const t = useTranslations("nav");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  function handleNavigate(href: string) {
    setOpen(false);
    router.push(href);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-sm text-muted-foreground hover:bg-accent"
        aria-label={t("search")}
      >
        <Search className="h-4 w-4 shrink-0" />
        <span className="flex-1 text-left">{t("search")}</span>
        <kbd className="hidden rounded border border-border px-1 text-xs sm:inline">⌘K</kbd>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="top-[20%] translate-y-0">
          <DialogHeader>
            <DialogTitle>{t("search")}</DialogTitle>
          </DialogHeader>
          <Input
            placeholder={t("searchPlaceholder")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {open && <SearchResults query={query} onNavigate={handleNavigate} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
