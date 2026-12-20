"use client";

import { useFormatter, useTranslations } from "next-intl";
import { IconTrash as Trash2 } from "@tabler/icons-react";
import { UserRole, type InviteInfo } from "@arcula/shared-types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

/** One pending invite: who can use it, the role it gives, when it runs out. */
export function InviteRow({
  invite,
  onDelete,
}: {
  invite: InviteInfo;
  onDelete: (invite: InviteInfo) => void;
}) {
  const t = useTranslations("admin");
  const format = useFormatter();
  const who = invite.email ?? t("inviteAnyone");

  return (
    <li className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1 space-y-1">
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
          <span className="truncate">{who}</span>
          {invite.role === UserRole.ADMIN ? (
            <Badge variant="secondary">{t("roleAdmin")}</Badge>
          ) : (
            <Badge variant="outline">{t("roleMember")}</Badge>
          )}
        </p>
        <p className="text-xs text-muted-foreground">
          {t("linkExpires", {
            time: format.dateTime(new Date(invite.expiresAt), {
              dateStyle: "medium",
              timeStyle: "short",
            }),
          })}
        </p>
      </div>
      <Button
        variant="ghost"
        size="icon"
        className="h-11 w-11 shrink-0 text-muted-foreground hover:text-destructive sm:h-8 sm:w-8"
        aria-label={t("deleteInviteFor", { who })}
        onClick={() => onDelete(invite)}
      >
        <Trash2 aria-hidden className="h-4 w-4" />
      </Button>
    </li>
  );
}
