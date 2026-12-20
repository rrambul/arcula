import type { AiStatus } from "../api/use-ai-status";

const NOTICE_PREFIX = "arcula:ai-notice:";

/** The key that remembers, per user and per provider, that the notice was read. */
export function noticeKey(userId: string, status: AiStatus): string {
  return `${NOTICE_PREFIX}${userId}:${status.provider ?? "off"}:${status.endpoint ?? ""}`;
}

/**
 * Whether to show the data notice: AI is on and this user has not read the
 * notice for this provider. A new provider or host asks again, since the data
 * would go somewhere new.
 */
export function shouldShowNotice(
  status: AiStatus | undefined,
  userId: string | undefined,
  storage: Pick<Storage, "getItem">,
): boolean {
  if (!status?.enabled || !userId) return false;
  try {
    return storage.getItem(noticeKey(userId, status)) === null;
  } catch {
    // Storage blocked: show it every time rather than never.
    return true;
  }
}

/** The message key that says where the data goes. */
export function destinationKey(status: AiStatus): "noticeLocal" | "noticeRemote" {
  return status.local ? "noticeLocal" : "noticeRemote";
}
