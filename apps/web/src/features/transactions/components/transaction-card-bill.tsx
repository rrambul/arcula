"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { toast } from "sonner";
import { formatCurrency } from "@arcula/shared-utils";
import { useMarkTransactionsPaid } from "../api/use-transactions";
import { getDoneStatus, sumAmounts } from "../lib/transactions";
import type { CardBill } from "../use-card-bill";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { IconCreditCard as CreditCard } from "@tabler/icons-react";

/**
 * The selected card's statement closing in the month: a banner with the unpaid
 * count and total, and a confirmation that marks every one of those charges settled in a
 * single request. The banner hides itself when there's nothing left to pay.
 */
export function TransactionCardBill({
  cardName,
  bill: { cycleEnd, transactions },
}: {
  cardName: string;
  bill: CardBill;
}) {
  const t = useTranslations("transactions");
  const tc = useTranslations("common");
  const format = useFormatter();
  const markCardPaidMutation = useMarkTransactionsPaid();
  const [payCardOpen, setPayCardOpen] = useState(false);
  const total = sumAmounts(transactions);
  const closing = format.dateTime(new Date(cycleEnd), {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

  function handleMarkCardPaid() {
    markCardPaidMutation.mutate(
      transactions.map((tx) => ({ id: tx.id, status: getDoneStatus(tx.type) })),
      {
        onSuccess: () => {
          toast.success(t("cardPaidSuccess", { count: transactions.length }));
          setPayCardOpen(false);
        },
      },
    );
  }

  return (
    <>
      {transactions.length > 0 && (
        <div className="animate-fade-up flex flex-col gap-2 rounded-lg border border-primary/20 bg-primary/5 p-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm">
            <span className="font-medium text-foreground">{cardName}</span>
            <span className="text-muted-foreground">
              {" · "}
              {t("cardStatementCloses", { date: closing })}
              {" · "}
              {t("cardOpenCharges", { count: transactions.length })}
              {" · "}
            </span>
            <span className="font-semibold tabular-nums text-foreground">
              {formatCurrency(total)}
            </span>
          </p>
          <Button
            size="sm"
            className="self-start sm:self-auto"
            onClick={() => setPayCardOpen(true)}
            disabled={markCardPaidMutation.isPending}
          >
            <CreditCard aria-hidden className="mr-2 h-4 w-4" />
            {t("markCardPaid")}
          </Button>
        </div>
      )}

      <Dialog open={payCardOpen} onOpenChange={setPayCardOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("markCardPaidTitle")}</DialogTitle>
            <DialogDescription>
              {t("markCardPaidConfirm", {
                count: transactions.length,
                card: cardName,
                date: closing,
                total: formatCurrency(total),
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col gap-2 sm:flex-row sm:gap-0">
            <Button variant="outline" onClick={() => setPayCardOpen(false)}>
              {tc("cancel")}
            </Button>
            <Button onClick={handleMarkCardPaid} disabled={markCardPaidMutation.isPending}>
              {markCardPaidMutation.isPending ? tc("saving") : t("markCardPaidAction")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
