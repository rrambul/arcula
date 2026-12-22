"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { SessionInfo } from "@arcula/shared-types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LoadErrorAlert } from "@/components/ui/load-error-alert";
import { useRevokeOtherSessions, useRevokeSession, useSessions } from "../api/use-sessions";
import { orderSessions, VISIBLE_SESSIONS } from "../lib/devices";
import { SettingsDeviceRow } from "./settings-device-row";

/**
 * The devices signed in to this account; any but this one can be signed out
 * from here, one at a time or all at once. A long list shows its first few
 * (this device first, then the most recent) until "Show all".
 */
export function SettingsDevicesSection() {
  const t = useTranslations("settings");
  const { data, isLoading, error, refetch } = useSessions();
  const revoke = useRevokeSession();
  const revokeOthers = useRevokeOtherSessions();
  const [showAll, setShowAll] = useState(false);
  const sessions = useMemo(() => orderSessions(data ?? []), [data]);
  const visible = showAll ? sessions : sessions.slice(0, VISIBLE_SESSIONS);
  const hidden = sessions.length - visible.length;
  const others = sessions.filter((session) => !session.current).length;

  function handleSignOut(session: SessionInfo) {
    revoke.mutate(session.id, { onSuccess: () => toast.success(t("deviceSignedOut")) });
  }

  function handleSignOutOthers() {
    revokeOthers.mutate(undefined, {
      onSuccess: () => toast.success(t("otherDevicesSignedOut", { count: others })),
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2" className="text-lg">
          {t("devices")}
        </CardTitle>
        <CardDescription>{t("devicesDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : error ? (
          <LoadErrorAlert
            message={t("devicesLoadFailed")}
            error={error}
            onRetry={() => void refetch()}
          />
        ) : (
          <>
            <ul className="divide-y divide-border">
              {visible.map((session) => (
                <SettingsDeviceRow
                  key={session.id}
                  session={session}
                  onSignOut={handleSignOut}
                  isSigningOut={revoke.isPending && revoke.variables === session.id}
                />
              ))}
            </ul>
            {(hidden > 0 || others > 1) && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                {hidden > 0 ? (
                  <Button variant="ghost" size="sm" onClick={() => setShowAll(true)}>
                    {t("showAllDevices", { count: sessions.length })}
                  </Button>
                ) : (
                  <span />
                )}
                {others > 1 && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={revokeOthers.isPending}
                    onClick={handleSignOutOthers}
                  >
                    {revokeOthers.isPending ? t("signingOutDevice") : t("signOutOtherDevices")}
                  </Button>
                )}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
