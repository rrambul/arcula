"use client";

import { useTranslations } from "next-intl";
import { IconUserPlus as UserPlus } from "@tabler/icons-react";
import type { InviteInfo } from "@arcula/shared-types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LoadErrorAlert } from "@/components/ui/load-error-alert";
import { useDialogState } from "@/lib/use-dialog-state";
import { useInvites } from "../api/use-admin";
import { InviteRow } from "./invite-row";
import { CreateInviteDialog } from "./create-invite-dialog";
import { DeleteInviteDialog } from "./delete-invite-dialog";

/** Pending invite links, and the way to make a new one. */
export function InvitesCard() {
  const t = useTranslations("admin");
  const { data: invites, isLoading, error, refetch } = useInvites();
  const dialog = useDialogState<{ create: undefined; delete: InviteInfo }>();

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex flex-col gap-3 space-y-0 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <CardTitle as="h2" className="text-lg">
            {t("invitesTitle")}
          </CardTitle>
          <CardDescription>{t("invitesDescription")}</CardDescription>
        </div>
        <Button size="sm" className="shrink-0" onClick={() => dialog.open("create")}>
          <UserPlus aria-hidden className="mr-2 h-4 w-4" />
          {t("inviteSomeone")}
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : error ? (
          <LoadErrorAlert
            message={t("invitesLoadFailed")}
            error={error}
            onRetry={() => void refetch()}
          />
        ) : !invites?.length ? (
          <p className="text-sm text-muted-foreground">{t("noInvites")}</p>
        ) : (
          <ul className="divide-y divide-border">
            {invites.map((invite) => (
              <InviteRow
                key={invite.id}
                invite={invite}
                onDelete={(target) => dialog.open("delete", target)}
              />
            ))}
          </ul>
        )}
      </CardContent>
      <CreateInviteDialog open={dialog.isOpen("create")} onClose={dialog.onClose("create")} />
      <DeleteInviteDialog target={dialog.targetOf("delete")} onClose={dialog.onClose("delete")} />
    </Card>
  );
}
