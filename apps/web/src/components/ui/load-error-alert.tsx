"use client";

import { useTranslations } from "next-intl";
import { ApiError } from "@/lib/api-error";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

/**
 * A failed load, said in plain words with a retry. The server's own message
 * never shows (it is English and technical); its request id does, in small
 * text, so a support request can be matched to the API logs.
 */
export function LoadErrorAlert({
  message,
  onRetry,
  error,
}: {
  message: string;
  onRetry: () => void;
  error?: unknown;
}) {
  const tc = useTranslations("common");
  const requestId = error instanceof ApiError ? error.requestId : null;
  return (
    <Alert variant="destructive">
      <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
        <span className="space-y-0.5">
          <span className="block">{message}</span>
          {requestId && (
            <span className="block text-xs text-muted-foreground">
              {tc("requestId", { id: requestId })}
            </span>
          )}
        </span>
        <Button variant="outline" size="sm" onClick={onRetry}>
          {tc("tryAgain")}
        </Button>
      </AlertDescription>
    </Alert>
  );
}
