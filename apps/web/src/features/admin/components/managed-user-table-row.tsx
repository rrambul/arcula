"use client";

import { useTranslations } from "next-intl";
import type { ManagedUser } from "@arcula/shared-types";
import { useFormatDay } from "@/lib/use-format-day";
import { cn } from "@/lib/utils";
import { managedUserName } from "../lib/managed-users";
import { ManagedUserBadges } from "./managed-user-badges";
import { ManagedUserActionsMenu, type ManagedUserActions } from "./managed-user-actions-menu";
import { YouBadge } from "./you-badge";

/** One user in the desktop table: name, email, role and status, join date, actions. */
export function ManagedUserTableRow({
  user,
  isSelf,
  actions,
}: {
  user: ManagedUser;
  isSelf: boolean;
  actions: ManagedUserActions;
}) {
  const t = useTranslations("admin");
  const formatDay = useFormatDay();
  return (
    <tr className={cn("border-b last:border-0", user.disabledAt && "text-muted-foreground")}>
      <th scope="row" className="px-3 py-2.5 text-left font-medium">
        <span className="flex items-center gap-2">
          <span className="truncate">{managedUserName(user)}</span>
          {isSelf && <YouBadge />}
        </span>
      </th>
      <td className="max-w-[16rem] truncate px-3 py-2.5">{user.email}</td>
      <td className="px-3 py-2.5">
        <ManagedUserBadges user={user} />
      </td>
      <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{formatDay(user.createdAt)}</td>
      <td className="px-3 py-1.5 text-right">
        {isSelf ? (
          <span className="sr-only">{t("noActionsForSelf")}</span>
        ) : (
          <ManagedUserActionsMenu user={user} actions={actions} />
        )}
      </td>
    </tr>
  );
}
