"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import {
  IconCircleCheck as CheckCircle,
  IconClock as Clock,
  IconAlertCircle as AlertCircle,
} from "@tabler/icons-react";
import { cn } from "@/lib/utils";

/** i18n key (in the `installments` namespace) for an installment's status. */
export function statusLabelKey(status: string): "paid" | "overdue" | "pending" {
  if (status === "PAID") return "paid";
  if (status === "OVERDUE") return "overdue";
  return "pending";
}

export function InstallmentStatusIcon({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  if (status === "PAID") {
    return <CheckCircle className={cn("shrink-0 text-green-600 dark:text-green-400", className)} />;
  }
  if (status === "OVERDUE") {
    return <AlertCircle className={cn("shrink-0 text-red-500 dark:text-red-400", className)} />;
  }
  return <Clock className={cn("shrink-0 text-muted-foreground", className)} />;
}

export function InstallmentStatusBadge({
  status,
  pendingVariant = "outline",
  className,
}: {
  status: string;
  /** Pending reads as a quiet outline in dense lists, a filled chip in the month view. */
  pendingVariant?: "outline" | "secondary";
  className?: string;
}) {
  const t = useTranslations("installments");
  const variant =
    status === "PAID" ? "default" : status === "OVERDUE" ? "destructive" : pendingVariant;
  return (
    <Badge variant={variant} className={className}>
      {t(statusLabelKey(status))}
    </Badge>
  );
}
