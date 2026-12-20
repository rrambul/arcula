"use client";

import { useTranslations } from "next-intl";
import type { PurchaseWishlistItem } from "@arcula/shared-types";
import { formatCurrency, splitInstallmentAmount } from "@arcula/shared-utils";
import { IconWallet as Wallet } from "@tabler/icons-react";
import { PAYMENT_METHOD_LABEL_KEY } from "../lib/payment";

/**
 * How the item will be paid: the method and, when the price is split, what each
 * installment costs. Renders nothing for an item with neither.
 */
export function WishlistPaymentBadge({
  item,
}: {
  item: Pick<PurchaseWishlistItem, "price" | "paymentMethod" | "installments">;
}) {
  const t = useTranslations("wishlist");
  const installmentAmount = splitInstallmentAmount(item.price, item.installments);
  const parts = [
    item.paymentMethod ? t(PAYMENT_METHOD_LABEL_KEY[item.paymentMethod]) : null,
    installmentAmount === null
      ? null
      : t("installmentsBadge", {
          count: item.installments,
          amount: formatCurrency(installmentAmount),
        }),
  ].filter((part) => part !== null);
  if (parts.length === 0) return null;

  return (
    <span className="flex items-center gap-1 whitespace-nowrap">
      <Wallet className="h-3 w-3 shrink-0" />
      {parts.join(" · ")}
    </span>
  );
}
