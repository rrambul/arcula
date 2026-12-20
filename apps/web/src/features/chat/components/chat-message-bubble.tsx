"use client";

import { forwardRef } from "react";
import { IconUser as User } from "@tabler/icons-react";
import type { ChatMessage } from "@arcula/shared-types";
import { AssistantAvatar } from "@/components/ui/assistant-avatar";
import { Markdown } from "@/components/ui/markdown";
import { cn } from "@/lib/utils";

/** One turn of the conversation: the user's on the right, the assistant's (markdown) on the left. */
export const ChatMessageBubble = forwardRef<
  HTMLDivElement,
  { message: ChatMessage; className?: string }
>(function ChatMessageBubble({ message, className }, ref) {
  const fromUser = message.role === "user";
  return (
    <div
      ref={ref}
      className={cn("flex gap-2", fromUser ? "justify-end" : "justify-start", className)}
    >
      {!fromUser && <AssistantAvatar expression="idle" size={28} className="mt-0.5" />}
      <div
        className={cn(
          "max-w-[80%] rounded-lg px-3 py-2 text-sm",
          fromUser ? "whitespace-pre-wrap bg-primary text-primary-foreground" : "bg-muted",
        )}
      >
        {fromUser ? message.content : <Markdown>{message.content}</Markdown>}
      </div>
      {fromUser && (
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted">
          <User className="h-4 w-4" />
        </div>
      )}
    </div>
  );
});
