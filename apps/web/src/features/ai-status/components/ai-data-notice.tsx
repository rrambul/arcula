"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useCurrentUserId } from "@/lib/use-current-user-id";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAiStatus } from "../api/use-ai-status";
import { destinationKey, noticeKey, shouldShowNotice } from "../lib/ai-notice";

/**
 * Once per user and provider, before the AI features are used: what data the
 * AI features send, and where the provider runs. Lives in the dashboard
 * layout, so it shows on the first page after AI is turned on.
 */
export function AiDataNotice() {
  const t = useTranslations("aiStatus");
  const userId = useCurrentUserId();
  const { data: status } = useAiStatus();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(shouldShowNotice(status, userId, window.localStorage));
  }, [status, userId]);

  if (!status?.enabled || !userId) return null;

  function acknowledge() {
    if (!status || !userId) return;
    try {
      window.localStorage.setItem(noticeKey(userId, status), "1");
    } catch {
      /* storage blocked: it shows again next time */
    }
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && acknowledge()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("noticeTitle")}</DialogTitle>
          <DialogDescription>{t("noticeWhat")}</DialogDescription>
        </DialogHeader>
        <p className="text-sm">{t(destinationKey(status), { endpoint: status.endpoint ?? "" })}</p>
        <p className="text-sm text-muted-foreground">{t("noticeAdmin")}</p>
        <DialogFooter>
          <Button onClick={acknowledge}>{t("noticeOk")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
