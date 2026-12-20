"use client";

import { useLocale, useTranslations } from "next-intl";
import {
  IconExternalLink as ArrowSquareOut,
  IconRefresh as ArrowsClockwise,
  IconAlertTriangle as AlertTriangle,
} from "@tabler/icons-react";
import type { GoogleDriveStatus } from "@arcula/shared-types";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { driveErrorKey, formatSyncTime } from "../lib/google-drive-sync";

/** The connected account: when it last synced, the automatic-sync switch and the actions. */
export function GoogleDriveConnectedPanel({
  status,
  onSync,
  isSyncing,
  onAutoSyncChange,
  isUpdating,
  onReconnect,
  isReconnecting,
  onDisconnect,
}: {
  status: GoogleDriveStatus;
  onSync: () => void;
  isSyncing: boolean;
  onAutoSyncChange: (autoSync: boolean) => void;
  isUpdating: boolean;
  onReconnect: () => void;
  isReconnecting: boolean;
  onDisconnect: () => void;
}) {
  const t = useTranslations("googleDrive");
  const locale = useLocale();
  const revoked = status.status === "REVOKED";
  const errorKey = status.lastError ? driveErrorKey(status.lastError) : null;

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="font-medium">
            {t("connectedAs", { email: status.googleEmail ?? "" })}
          </span>
          {status.folderUrl && (
            <a
              href={status.folderUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-primary hover:underline"
            >
              {t("openFolder")}
              <ArrowSquareOut className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          {status.lastSyncedAt
            ? t("lastSynced", { time: formatSyncTime(status.lastSyncedAt, locale) })
            : t("neverSynced")}
          {" · "}
          {t("syncedMonths", { count: status.syncedMonths })}
        </p>
      </div>

      {/* Read before the user opens the sheets: edits made in them are lost. */}
      <Alert
        role="note"
        className="border-amber-700/30 bg-amber-500/[0.06] py-3 dark:border-amber-400/30"
      >
        <AlertTriangle aria-hidden className="h-4 w-4 !text-amber-700 dark:!text-amber-400" />
        <AlertDescription className="text-amber-700 dark:text-amber-400">
          {t("overwriteNote")}
        </AlertDescription>
      </Alert>

      {revoked ? (
        <Alert variant="destructive" className="text-sm">
          {t("revoked")}
        </Alert>
      ) : (
        status.lastError && (
          <div className="space-y-1 text-sm text-destructive">
            <p>{errorKey ? t(errorKey) : t("lastError")}</p>
            {!errorKey && (
              <details className="text-xs text-muted-foreground">
                <summary className="cursor-pointer">{t("errorDetails")}</summary>
                <p className="mt-1 break-words">{status.lastError}</p>
              </details>
            )}
          </div>
        )
      )}

      <div className="flex items-center justify-between gap-4 rounded-md border border-border px-4 py-3">
        <div className="space-y-0.5">
          <Label htmlFor="drive-auto-sync" className="cursor-pointer">
            {t("autoSync")}
          </Label>
          <p className="text-xs text-muted-foreground">{t("autoSyncDescription")}</p>
        </div>
        <Switch
          id="drive-auto-sync"
          // Revoked access syncs nothing, so the switch must not read as on.
          checked={status.autoSync && !revoked}
          disabled={revoked || isUpdating}
          onCheckedChange={onAutoSyncChange}
          aria-label={t("autoSync")}
        />
      </div>

      {/* Reversed on a phone, so the main action comes first and Disconnect last. */}
      <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={onDisconnect}>
          {t("disconnect")}
        </Button>
        {revoked ? (
          <Button onClick={onReconnect} disabled={isReconnecting}>
            {isReconnecting ? t("connecting") : t("reconnect")}
          </Button>
        ) : (
          <Button variant="outline" onClick={onSync} disabled={isSyncing}>
            <ArrowsClockwise className={cn("mr-2 h-4 w-4", isSyncing && "animate-spin")} />
            {isSyncing ? t("syncing") : t("syncNow")}
          </Button>
        )}
      </div>
    </div>
  );
}
