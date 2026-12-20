"use client";

import { useLocale, useTranslations } from "next-intl";
import {
  IconMessageCircle as ChatCircle,
  IconPencil as Pencil,
  IconTrash as Trash2,
} from "@tabler/icons-react";
import type { ChatThread } from "@arcula/shared-types";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { formatDayMonth } from "@/lib/month-label";
import { useDialogState } from "@/lib/use-dialog-state";
import { useChatThreads } from "../api/use-chat";
import { ChatThreadRenameDialog } from "./chat-thread-rename-dialog";
import { ChatThreadDeleteDialog } from "./chat-thread-delete-dialog";

interface ChatHistoryProps {
  activeThreadId: string | null;
  onSelect: (threadId: string) => void;
}

/**
 * Rename and delete sit over the end of the row: with a mouse they show on
 * hover or focus, so the title gets the full width the rest of the time; on a
 * touch screen, which has no hover, they always show at 44px.
 */
const ROW_ACTION =
  "h-7 w-7 [@media(hover:none)]:h-11 [@media(hover:none)]:w-11 [&_svg]:h-3.5 [&_svg]:w-3.5";

/** The saved-conversation list beside the chat. Threads are created server-side on the first reply. */
export function ChatHistory({ activeThreadId, onSelect }: ChatHistoryProps) {
  const t = useTranslations("chat.history");
  const locale = useLocale();
  const { data: threads, isLoading } = useChatThreads();
  const dialog = useDialogState<{ rename: ChatThread; delete: ChatThread }>();

  return (
    <>
      <div className="space-y-1">
        {isLoading && (
          <div className="space-y-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        )}

        {!isLoading && threads?.length === 0 && (
          <p className="px-2 py-6 text-center text-xs text-muted-foreground">{t("empty")}</p>
        )}

        {threads?.map((thread) => {
          const active = thread.id === activeThreadId;
          return (
            <div
              key={thread.id}
              className={cn(
                "group relative rounded-md transition-colors hover:bg-muted",
                active && "bg-muted",
              )}
            >
              <button
                type="button"
                onClick={() => onSelect(thread.id)}
                aria-current={active ? "true" : undefined}
                className="flex w-full min-w-0 items-center gap-2 rounded-md px-2 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [@media(hover:none)]:pr-24"
              >
                <ChatCircle className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-foreground">{thread.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {formatDayMonth(thread.updatedAt, locale)}
                    {thread.lastMessage && <> · {thread.lastMessage}</>}
                  </span>
                </span>
              </button>
              <div className="absolute inset-y-0 right-1 flex items-center gap-0.5 rounded-r-md bg-gradient-to-l from-muted from-70% to-transparent pl-6 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:bg-none [@media(hover:none)]:opacity-100">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={ROW_ACTION}
                  aria-label={t("rename")}
                  onClick={() => dialog.open("rename", thread)}
                >
                  <Pencil />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={ROW_ACTION}
                  aria-label={t("delete")}
                  onClick={() => dialog.open("delete", thread)}
                >
                  <Trash2 />
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <ChatThreadRenameDialog
        target={dialog.targetOf("rename")}
        onClose={dialog.onClose("rename")}
      />
      <ChatThreadDeleteDialog
        target={dialog.targetOf("delete")}
        onClose={dialog.onClose("delete")}
      />
    </>
  );
}
