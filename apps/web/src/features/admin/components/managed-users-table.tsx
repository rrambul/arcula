"use client";

import { useTranslations } from "next-intl";
import type { ManagedUser } from "@arcula/shared-types";
import { useIsMobile } from "@/hooks/use-mobile";
import type { ManagedUserActions } from "./managed-user-actions-menu";
import { ManagedUserStackedRow } from "./managed-user-stacked-row";
import { ManagedUserTableRow } from "./managed-user-table-row";

/** The install's users: a table on desktop, one stacked row each on a phone. */
export function ManagedUsersTable({
  users,
  selfId,
  actions,
}: {
  users: ManagedUser[];
  selfId: string | null;
  actions: ManagedUserActions;
}) {
  const t = useTranslations("admin");
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <ul className="divide-y overflow-hidden rounded-lg border">
        {users.map((user) => (
          <ManagedUserStackedRow
            key={user.id}
            user={user}
            isSelf={user.id === selfId}
            actions={actions}
          />
        ))}
      </ul>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/30 text-xs text-muted-foreground">
              <th scope="col" className="px-3 py-2 text-left font-medium">
                {t("colName")}
              </th>
              <th scope="col" className="px-3 py-2 text-left font-medium">
                {t("colEmail")}
              </th>
              <th scope="col" className="px-3 py-2 text-left font-medium">
                {t("colRole")}
              </th>
              <th scope="col" className="px-3 py-2 text-left font-medium">
                {t("colJoined")}
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                <span className="sr-only">{t("colActions")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <ManagedUserTableRow
                key={user.id}
                user={user}
                isSelf={user.id === selfId}
                actions={actions}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
