import type { GoogleDriveSyncResult } from "@arcula/shared-types";

/** The `googleDrive.*` message that reports a sync run, with its values. */
export function syncResultMessage(result: GoogleDriveSyncResult): {
  key: "syncUpToDate" | "syncDone" | "syncPartial";
  values: { count: number; remaining: number };
} {
  const values = { count: result.synced, remaining: result.remaining };
  if (result.remaining > 0) return { key: "syncPartial", values };
  if (result.synced === 0) return { key: "syncUpToDate", values };
  return { key: "syncDone", values };
}

/** A sync timestamp as short date and time in the user's locale. */
export function formatSyncTime(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" }).format(
    new Date(iso),
  );
}

/** What went wrong on Google's redirect back, as a `googleDrive.*` message key; null when it carries a code. */
export function callbackProblem(params: {
  error: string | null;
  code: string | null;
  state: string | null;
}): "callbackDenied" | "callbackMissing" | null {
  if (params.error) return "callbackDenied";
  if (!params.code || !params.state) return "callbackMissing";
  return null;
}

/**
 * The `googleDrive.*` message for a known cause of a failed sync, or null when
 * the cause is not one we can explain (the raw text then goes in a details
 * disclosure). Google answers in English and in its own terms.
 */
export function driveErrorKey(
  lastError: string,
): "errorScopes" | "errorQuota" | "errorNotFound" | null {
  const text = lastError.toLowerCase();
  if (/insufficient|scope|permission|\(403\)|forbidden/.test(text)) return "errorScopes";
  if (/quota|rate ?limit|\(429\)|too many/.test(text)) return "errorQuota";
  if (/not ?found|\(404\)/.test(text)) return "errorNotFound";
  return null;
}
