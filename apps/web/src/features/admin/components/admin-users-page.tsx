"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { IconArrowLeft as ArrowLeft, IconLock as Lock } from "@tabler/icons-react";
import { UserRole } from "@arcula/shared-types";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthUser } from "@/lib/auth/use-auth-user";
import { ManagedUsersCard } from "./managed-users-card";
import { InvitesCard } from "./invites-card";
import { SignupModeCard } from "./signup-mode-card";

/**
 * The install's admin page: its users, pending invites and how sign-up works.
 * A member sees why it is empty, and nothing is fetched for them: every
 * /admin route would answer 403.
 */
export function AdminUsersPage() {
  const t = useTranslations("admin");
  const user = useAuthUser();

  return (
    <div className="w-full max-w-6xl space-y-6">
      <Link
        href="/settings"
        className="inline-flex min-h-8 items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="h-4 w-4" />
        {t("backToSettings")}
      </Link>

      <PageHeader title={t("title")} description={t("description")} />

      {!user ? (
        <Skeleton className="h-48 w-full" />
      ) : user.role !== UserRole.ADMIN ? (
        <EmptyState
          icon={Lock}
          title={t("adminOnlyTitle")}
          description={t("adminOnlyDescription")}
        />
      ) : (
        <div className="motion-stagger space-y-6">
          <ManagedUsersCard selfId={user.id} />
          <div className="grid gap-6 xl:grid-cols-2">
            <InvitesCard />
            <SignupModeCard />
          </div>
        </div>
      )}
    </div>
  );
}
