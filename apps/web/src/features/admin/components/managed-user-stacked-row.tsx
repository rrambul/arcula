"use client";

import { useTranslations } from "next-intl";
import type { ManagedUser } from "@arcula/shared-types";
import { useFormatDay } from "@/lib/use-format-day";
import { cn } from "@/lib/utils";
import { managedUserName } from "../lib/managed-users";
import { ManagedUserBadges } from "./managed-user-badges";
import { ManagedUserActionsMenu, type ManagedUserActions } from "./managed-user-actions-menu";
import { YouBadge } from "./you-badge";

/** One user on a phone: name and email, then role, status and join date, actions in reach. */
export function ManagedUserStackedRow({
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
    <li className={cn("px-3 py-3", user.disabledAt && "text-muted-foreground")}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="flex items-center gap-2 font-medium">
            <span className="truncate">{managedUserName(user)}</span>
            {isSelf && <YouBadge />}
          </p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        </div>
        {!isSelf && (
          <div className="-mr-2 -mt-2 flex shrink-0">
            <ManagedUserActionsMenu user={user} actions={actions} />
          </div>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <ManagedUserBadges user={user} />
        <span className="text-muted-foreground">
          {t("joined", { date: formatDay(user.createdAt) })}
        </span>
      </div>
    </li>
  );
}
