"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  IconAlertTriangle as Warning,
  IconCheck as Check,
  IconX as X,
  IconCircleCheck as CheckCircle,
  IconBan as Prohibit,
} from "@tabler/icons-react";
import type { ProposedAction } from "@arcula/shared-types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useConfirmAction, useRejectAction } from "../api/use-chat";

interface ActionConfirmCardProps {
  action: ProposedAction;
  /**
   * The proposal as the server answered the confirm or dismiss, so the
   * conversation can turn this card into a receipt instead of leaving a live
   * Confirm on a write that already ran.
   */
  onDecided?: (action: ProposedAction) => void;
}

/**
 * The approval gate for a write the assistant wants to make.
 *
 * Everything shown here is rendered server-side from the payload that will
 * actually run — the assistant cannot write this text. That is deliberate: it
 * is the only thing standing between text the model was persuaded to produce
 * and a change to the user's money. The field list is therefore always visible,
 * never collapsed behind a "details" toggle, and there is no bulk-approve.
 */
export function ActionConfirmCard({ action, onDecided }: ActionConfirmCardProps) {
  const t = useTranslations("chat.actions");
  const confirmMutation = useConfirmAction();
  const rejectMutation = useRejectAction();
  const busy = confirmMutation.isPending || rejectMutation.isPending;

  const decided = action.status !== "PENDING";

  async function handleConfirm() {
    try {
      const result = await confirmMutation.mutateAsync(action.id);
      onDecided?.(result);
      if (result.status === "CONFIRMED") toast.success(t("applied"));
      else toast.error(result.error ?? t("failed"));
    } catch {
      toast.error(t("failed"));
    }
  }

  async function handleReject() {
    try {
      const result = await rejectMutation.mutateAsync(action.id);
      onDecided?.(result);
      toast.success(t("dismissed"));
    } catch {
      toast.error(t("failed"));
    }
  }

  if (decided) {
    const applied = action.status === "CONFIRMED";
    return (
      <div
        className={cn(
          "flex items-start gap-2 rounded-lg border px-3 py-2 text-sm",
          applied ? "border-primary/30 bg-primary/5" : "border-border bg-muted/40",
        )}
      >
        {applied ? (
          <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        ) : (
          <Prohibit className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
        )}
        <div>
          <p className="text-foreground">{action.summary}</p>
          <p className="text-xs text-muted-foreground">
            {applied ? t("applied") : action.error ? action.error : t("dismissed")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "space-y-3 rounded-lg border p-3",
        action.destructive
          ? "border-destructive/40 bg-destructive/5"
          : "border-primary/30 bg-primary/5",
      )}
      data-testid="action-confirm-card"
    >
      <div className="flex items-start gap-2">
        {action.destructive && <Warning className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-foreground">{action.summary}</p>
          <p className="text-xs text-muted-foreground">{t("needsApproval")}</p>
        </div>
        {action.destructive && (
          <Badge variant="destructive" className="shrink-0 text-xs">
            {t("destructive")}
          </Badge>
        )}
      </div>

      <dl className="space-y-1 rounded-md bg-background/70 px-3 py-2">
        {action.fields.map((field) => (
          <div key={field.key} className="flex items-baseline justify-between gap-3 text-sm">
            <dt className="shrink-0 text-xs text-muted-foreground">{t(`field.${field.key}`)}</dt>
            <dd className="min-w-0 break-words text-right text-foreground">{field.value}</dd>
          </div>
        ))}
      </dl>

      {action.writeCount > 1 && (
        <p className="text-xs text-muted-foreground">
          {t("writeCount", { count: action.writeCount })}
        </p>
      )}

      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          variant={action.destructive ? "destructive" : "default"}
          onClick={handleConfirm}
          disabled={busy}
          className="flex-1"
        >
          <Check className="mr-1 h-4 w-4" />
          {action.destructive ? t("confirmDestructive") : t("confirm")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={handleReject}
          disabled={busy}
          className="flex-1"
        >
          <X className="mr-1 h-4 w-4" />
          {t("reject")}
        </Button>
      </div>
    </div>
  );
}
