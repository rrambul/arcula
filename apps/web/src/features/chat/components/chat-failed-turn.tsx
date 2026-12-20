"use client";

import { useTranslations } from "next-intl";
import { IconAlertCircle as AlertCircle, IconRefresh as RefreshCw } from "@tabler/icons-react";
import type { ChatConversation } from "@arcula/shared-utils";
import { Button } from "@/components/ui/button";
import { ChatMessageBubble } from "./chat-message-bubble";

/**
 * A question that got no answer: the question, dimmed, and the error with a
 * way to send it again. Not an assistant message: it never goes back to the
 * model as something the assistant said.
 */
export function ChatFailedTurn({
  turn,
  onRetry,
  disabled,
}: {
  turn: NonNullable<ChatConversation["failedTurn"]>;
  onRetry: (question: string) => void;
  disabled: boolean;
}) {
  const t = useTranslations("chat");
  return (
    <div className="space-y-2">
      {turn.question && (
        <ChatMessageBubble
          message={{ role: "user", content: turn.question }}
          className="opacity-60"
        />
      )}
      <div
        role="alert"
        className="flex flex-col items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm sm:flex-row sm:items-center sm:gap-3"
      >
        <span className="flex min-w-0 flex-1 items-center gap-2 text-foreground">
          <AlertCircle className="h-4 w-4 shrink-0 text-destructive" aria-hidden />
          {turn.message}
        </span>
        {turn.question && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onRetry(turn.question)}
            disabled={disabled}
          >
            <RefreshCw className="mr-1.5 h-4 w-4" />
            {t("retry")}
          </Button>
        )}
      </div>
    </div>
  );
}
