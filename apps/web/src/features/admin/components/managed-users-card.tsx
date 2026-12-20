"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { UserRole, type ManagedUser } from "@arcula/shared-types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LoadErrorAlert } from "@/components/ui/load-error-alert";
import { useDialogState } from "@/lib/use-dialog-state";
import { useManagedUsers, useUpdateManagedUser } from "../api/use-admin";
import { managedUserName, orderManagedUsers } from "../lib/managed-users";
import type { ManagedUserActions } from "./managed-user-actions-menu";
import { ManagedUsersTable } from "./managed-users-table";
import { DeleteManagedUserDialog } from "./delete-managed-user-dialog";
import { ResetLinkDialog } from "./reset-link-dialog";

/** Everyone with an account, with role, sign-in, reset-link and delete actions for the others. */
export function ManagedUsersCard({ selfId }: { selfId: string }) {
  const t = useTranslations("admin");
  const { data, isLoading, error, refetch } = useManagedUsers();
  const update = useUpdateManagedUser();
  const dialog = useDialogState<{ resetLink: ManagedUser; delete: ManagedUser }>();
  const users = useMemo(() => orderManagedUsers(data ?? [], selfId), [data, selfId]);

  const actions: ManagedUserActions = {
    onToggleRole: (user) => {
      const role = user.role === UserRole.ADMIN ? UserRole.MEMBER : UserRole.ADMIN;
      const name = managedUserName(user);
      update.mutate(
        { id: user.id, data: { role } },
        {
          onSuccess: () =>
            toast.success(t(role === UserRole.ADMIN ? "roleNowAdmin" : "roleNowMember", { name })),
        },
      );
    },
    onToggleDisabled: (user) => {
      const disabled = !user.disabledAt;
      const name = managedUserName(user);
      update.mutate(
        { id: user.id, data: { disabled } },
        { onSuccess: () => toast.success(t(disabled ? "userDisabled" : "userEnabled", { name })) },
      );
    },
    onResetLink: (user) => dialog.open("resetLink", user),
    onDelete: (user) => dialog.open("delete", user),
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2" className="text-lg">
          {t("usersTitle")}
        </CardTitle>
        <CardDescription>{t("usersDescription")}</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : error ? (
          <LoadErrorAlert
            message={t("usersLoadFailed")}
            error={error}
            onRetry={() => void refetch()}
          />
        ) : (
          <ManagedUsersTable users={users} selfId={selfId} actions={actions} />
        )}
      </CardContent>
      <ResetLinkDialog
        target={dialog.targetOf("resetLink")}
        onClose={dialog.onClose("resetLink")}
      />
      <DeleteManagedUserDialog
        target={dialog.targetOf("delete")}
        onClose={dialog.onClose("delete")}
      />
    </Card>
  );
}
