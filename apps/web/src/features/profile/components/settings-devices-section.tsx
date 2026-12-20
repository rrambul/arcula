"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { SessionInfo } from "@arcula/shared-types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LoadErrorAlert } from "@/components/ui/load-error-alert";
import { useRevokeSession, useSessions } from "../api/use-sessions";
import { orderSessions } from "../lib/devices";
import { SettingsDeviceRow } from "./settings-device-row";

/** The devices signed in to this account; any but this one can be signed out from here. */
export function SettingsDevicesSection() {
  const t = useTranslations("settings");
  const { data, isLoading, error, refetch } = useSessions();
  const revoke = useRevokeSession();
  const sessions = useMemo(() => orderSessions(data ?? []), [data]);

  function handleSignOut(session: SessionInfo) {
    revoke.mutate(session.id, { onSuccess: () => toast.success(t("deviceSignedOut")) });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2" className="text-lg">
          {t("devices")}
        </CardTitle>
        <CardDescription>{t("devicesDescription")}</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : error ? (
          <LoadErrorAlert
            message={t("devicesLoadFailed")}
            error={error}
            onRetry={() => void refetch()}
          />
        ) : (
          <ul className="divide-y divide-border">
            {sessions.map((session) => (
              <SettingsDeviceRow
                key={session.id}
                session={session}
                onSignOut={handleSignOut}
                isSigningOut={revoke.isPending && revoke.variables === session.id}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
