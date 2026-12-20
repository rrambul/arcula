"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { TransactionType } from "@arcula/shared-types";
import { pickOption } from "@/lib/pick-option";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const TYPES = [TransactionType.EXPENSE, TransactionType.RECEIVABLE];

/**
 * Expenses / Income switch above the list, as ARIA tabs (arrow keys move
 * between them); the children are the active tab's panel.
 */
export function TransactionTypeTabs({
  value,
  onChange,
  children,
}: {
  value: TransactionType;
  onChange: (type: TransactionType) => void;
  children: ReactNode;
}) {
  const tc = useTranslations("common");

  return (
    <Tabs
      value={value}
      onValueChange={(next) => {
        const type = pickOption(TYPES, next);
        if (type) onChange(type);
      }}
    >
      <TabsList className="grid w-full grid-cols-2 sm:inline-grid sm:w-auto">
        <TabsTrigger value={TransactionType.EXPENSE} className="min-h-9 sm:px-6">
          {tc("expenses")}
        </TabsTrigger>
        <TabsTrigger value={TransactionType.RECEIVABLE} className="min-h-9 sm:px-6">
          {tc("income")}
        </TabsTrigger>
      </TabsList>
      <TabsContent value={value} className="mt-4 space-y-4 focus-visible:ring-offset-4">
        {children}
      </TabsContent>
    </Tabs>
  );
}
