"use client";

import { useEffect } from "react";
import { useFormatter, useTranslations } from "next-intl";
import type { ManagedUser } from "@arcula/shared-types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/responsive-dialog";
import { useCreateResetLink } from "../api/use-admin";
import { managedUserName } from "../lib/managed-users";
import { CopyLinkField } from "./copy-link-field";

/**
 * Makes a one-time password reset link for a user, on a button press rather
 * than on open: each link is a credential, so none is made by accident.
 */
export function ResetLinkDialog({
  target,
  onClose,
}: {
  target: ManagedUser | null;
  onClose: () => void;
}) {
  const t = useTranslations("admin");
  const tc = useTranslations("common");
  const format = useFormatter();
  const resetLink = useCreateResetLink();
  const { reset } = resetLink;
  const link = resetLink.data;
  const name = target ? managedUserName(target) : "";

  // A link made for one user must not show when the dialog opens for the next.
  useEffect(() => {
    if (!target) reset();
  }, [target, reset]);

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("resetLinkTitle", { name })}</DialogTitle>
          <DialogDescription>{t("resetLinkDescription", { name })}</DialogDescription>
        </DialogHeader>
        {link && (
          <div className="space-y-3">
            <CopyLinkField id="reset-link-url" url={link.url} />
            <p className="text-xs text-muted-foreground">
              {t("linkExpires", {
                time: format.dateTime(new Date(link.expiresAt), {
                  dateStyle: "medium",
                  timeStyle: "short",
                }),
              })}
            </p>
            <p className="text-sm">{t("resetLinkSendPrivately", { name })}</p>
          </div>
        )}
        <DialogFooter>
          {link ? (
            <Button onClick={onClose}>{t("done")}</Button>
          ) : (
            <>
              <Button variant="outline" onClick={onClose}>
                {tc("cancel")}
              </Button>
              <Button
                disabled={resetLink.isPending}
                onClick={() => target && resetLink.mutate(target.id)}
              >
                {resetLink.isPending ? t("making") : t("resetLinkMake")}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
