"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useDialogState } from "@/lib/use-dialog-state";
import {
  useGoogleDriveStatus,
  useStartGoogleDriveConnect,
  useSyncGoogleDrive,
  useUpdateGoogleDrive,
} from "../api/use-google-drive";
import { syncResultMessage } from "../lib/google-drive-sync";
import { GoogleDriveConnectPrompt } from "./google-drive-connect-prompt";
import { GoogleDriveConnectedPanel } from "./google-drive-connected-panel";
import { DisconnectGoogleDriveDialog } from "./disconnect-google-drive-dialog";

/** Settings card: connect Google Drive, and keep one spreadsheet per month there. */
export function GoogleDriveSection() {
  const t = useTranslations("googleDrive");
  const tc = useTranslations("common");
  const { data: status, isLoading, error, refetch } = useGoogleDriveStatus();
  const startConnect = useStartGoogleDriveConnect();
  const update = useUpdateGoogleDrive();
  const sync = useSyncGoogleDrive();
  const dialog = useDialogState<{ disconnect: undefined }>();
  const resetConnect = startConnect.reset;

  useEffect(() => {
    // Back from Google's consent screen without finishing, the browser may
    // restore this page as it was left, with the button still disabled.
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) resetConnect();
    }
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [resetConnect]);

  function handleConnect() {
    // Leaves the app for Google's consent screen; Google sends the user back
    // to /settings/google-drive/callback.
    startConnect.mutate(undefined, { onSuccess: ({ url }) => window.location.assign(url) });
  }

  function handleSync() {
    sync.mutate(undefined, {
      onSuccess: (result) => {
        const { key, values } = syncResultMessage(result);
        toast.success(t(key, values));
      },
    });
  }

  function handleAutoSync(autoSync: boolean) {
    update.mutate(
      { autoSync },
      { onSuccess: () => toast.success(t(autoSync ? "autoSyncOn" : "autoSyncOff")) },
    );
  }

  // Disabled from the click until the browser has left for Google.
  const isConnecting = startConnect.isPending || startConnect.isSuccess;

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2" className="text-lg">
          {t("title")}
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : error ? (
          <div className="flex flex-wrap items-center gap-3 text-sm text-destructive">
            <p>{tc("failedToLoad", { feature: t("title"), message: error.message })}</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              {tc("tryAgain")}
            </Button>
          </div>
        ) : !status?.available ? (
          <p className="text-sm text-muted-foreground">{t("unavailable")}</p>
        ) : !status.connected ? (
          <GoogleDriveConnectPrompt onConnect={handleConnect} isPending={isConnecting} />
        ) : (
          <GoogleDriveConnectedPanel
            status={status}
            onSync={handleSync}
            isSyncing={sync.isPending}
            onAutoSyncChange={handleAutoSync}
            isUpdating={update.isPending}
            onReconnect={handleConnect}
            isReconnecting={isConnecting}
            onDisconnect={() => dialog.open("disconnect")}
          />
        )}
      </CardContent>
      <DisconnectGoogleDriveDialog
        open={dialog.isOpen("disconnect")}
        onClose={dialog.onClose("disconnect")}
      />
    </Card>
  );
}
