"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useUiStore } from "@/lib/stores/ui-store";
import { useSelectedMonth } from "@/lib/stores/month-store";
import { TransactionFormDialog } from "./transaction-form-dialog";

/**
 * The one new-transaction form, mounted in the dashboard layout so quick-add
 * opens it on any page without leaving it. Open it with
 * `useUiStore.getState().openNewTransaction(type?, prefill?)`.
 */
export function NewTransactionDialog() {
  const { open, type, prefill, openedOn } = useUiStore((s) => s.newTransaction);
  const close = useUiStore((s) => s.closeNewTransaction);
  const month = useSelectedMonth();
  const pathname = usePathname();
  const onThisPage = open && openedOn === pathname;

  // The form fetches categories and funds, which most pages never need, so it
  // mounts on first open and then stays mounted for its close animation.
  const [used, setUsed] = useState(false);
  useEffect(() => {
    if (open) setUsed(true);
  }, [open]);

  // Navigating away closes it, like a dialog that belongs to the page.
  useEffect(() => {
    if (open && openedOn !== pathname) close();
  }, [open, openedOn, pathname, close]);

  if (!used && !onThisPage) return null;

  return (
    <TransactionFormDialog
      open={onThisPage}
      onOpenChange={(next) => !next && close()}
      defaultType={type}
      defaultMonth={month}
      prefill={prefill}
    />
  );
}
