"use client";

import { useTranslations } from "next-intl";
import { UserRole, type ManagedUser } from "@arcula/shared-types";
import { Badge } from "@/components/ui/badge";

/** A user's role, and "Disabled" when their account can't sign in. */
export function ManagedUserBadges({ user }: { user: ManagedUser }) {
  const t = useTranslations("admin");
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {user.role === UserRole.ADMIN ? (
        <Badge variant="secondary">{t("roleAdmin")}</Badge>
      ) : (
        <Badge variant="outline">{t("roleMember")}</Badge>
      )}
      {user.disabledAt && <Badge variant="warning">{t("disabled")}</Badge>}
    </span>
  );
}
