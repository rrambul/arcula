"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useUiStore } from "@/lib/stores/ui-store";
import { GlobalSearchResults } from "./global-search-results";

/**
 * The search dialog and its ⌘K / Ctrl+K shortcut, mounted once in the dashboard
 * layout. The sidebar renders only a trigger (`GlobalSearchTrigger`): the rail
 * and the phone drawer each render the nav, so a dialog in the nav meant two
 * listeners and two dialogs stacked on one keypress.
 */
export function GlobalSearch() {
  const router = useRouter();
  const t = useTranslations("nav");
  const open = useUiStore((s) => s.searchOpen);
  const setOpen = useUiStore((s) => s.setSearchOpen);
  const toggle = useUiStore((s) => s.toggleSearch);
  const [query, setQuery] = useState("");

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        toggle();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggle]);

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  function handleNavigate(href: string) {
    setOpen(false);
    router.push(href);
  }

  return (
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
        {open && <GlobalSearchResults query={query} onNavigate={handleNavigate} />}
      </DialogContent>
    </Dialog>
  );
}
