"use client";

import { useState } from "react";
import { CreditCardList } from "@/features/credit-cards";
import {
  CardInstallments,
  InstallmentFormDialog,
  InstallmentSummaryCard,
} from "@/features/installments";

export default function CreditCardsPage() {
  // The card a new installment purchase starts on, while its dialog is open.
  const [newOnCard, setNewOnCard] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <CreditCardList
        renderCardDetails={(card) => (
          <CardInstallments creditCardId={card.id} onCreate={() => setNewOnCard(card.id)} />
        )}
      />
      <InstallmentSummaryCard />
      <InstallmentFormDialog
        open={newOnCard !== null}
        onOpenChange={(open) => {
          if (!open) setNewOnCard(null);
        }}
        defaultCreditCardId={newOnCard ?? undefined}
      />
    </div>
  );
}
