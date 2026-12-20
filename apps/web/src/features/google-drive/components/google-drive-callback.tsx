"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconLoader2 as CircleNotch } from "@tabler/icons-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  useConnectGoogleDrive,
  useStartGoogleDriveConnect,
  useSyncGoogleDrive,
} from "../api/use-google-drive";
import { callbackProblem } from "../lib/google-drive-sync";

const SETTINGS_ANCHOR = "/settings#google-drive";

/**
 * Where Google sends the user back after the consent screen. Hands the code to
 * the API, runs the first sync, then returns to Settings. A failed first sync
 * still returns there: the card shows the error and a Sync now button.
 */
export function GoogleDriveCallback() {
  const t = useTranslations("googleDrive");
  const router = useRouter();
  const params = useSearchParams();
  const connect = useConnectGoogleDrive();
  const sync = useSyncGoogleDrive();
  const startConnect = useStartGoogleDriveConnect();
  const started = useRef(false);
  // TanStack keeps `mutate` stable across renders; the result objects are not.
  const { mutate: connectMutate } = connect;
  const { mutate: syncMutate } = sync;

  const code = params.get("code");
  const state = params.get("state");
  const problem = callbackProblem({ error: params.get("error"), code, state });

  useEffect(() => {
    // An authorization code works once; Strict Mode's second effect run must
    // not send it again.
    if (started.current || problem || !code || !state) return;
    started.current = true;
    connectMutate(
      { code, state },
      {
        onSuccess: () => {
          syncMutate(undefined, {
            onSettled: () => {
              toast.success(t("connected"));
              router.replace(SETTINGS_ANCHOR);
            },
          });
        },
      },
    );
    // Runs once per Google redirect: the mutations and router are stable, and
    // the params can't change without a new page load.
  }, [problem, code, state, connectMutate, syncMutate, router, t]);

  const failure = problem
    ? t(problem)
    : connect.error && t("callbackError", { message: connect.error.message });

  function retry() {
    // Back to Google's consent screen with a fresh state; it returns here again.
    startConnect.mutate(undefined, { onSuccess: ({ url }) => window.location.assign(url) });
  }
  // Disabled from the click until the browser has left for Google.
  const isRetrying = startConnect.isPending || startConnect.isSuccess;

  return (
    <Card className="mx-auto max-w-lg">
      <CardHeader>
        {/* The page's only heading: it is the page's h1. */}
        <CardTitle as="h1" className="text-lg">
          {failure ? t("callbackFailed") : t("callbackTitle")}
        </CardTitle>
        <CardDescription role="status" aria-live="polite">
          {failure ?? (connect.isSuccess ? t("callbackSyncing") : t("callbackWorking"))}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {failure ? (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button onClick={retry} disabled={isRetrying}>
              {isRetrying ? t("connecting") : t("callbackRetry")}
            </Button>
            <Button asChild variant="outline">
              <Link href={SETTINGS_ANCHOR}>{t("backToSettings")}</Link>
            </Button>
          </div>
        ) : (
          <CircleNotch className="h-6 w-6 animate-spin text-muted-foreground" aria-hidden />
        )}
      </CardContent>
    </Card>
  );
}
