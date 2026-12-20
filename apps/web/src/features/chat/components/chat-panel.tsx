"use client";

import { useReducer, useRef, useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import {
  IconBrain as Brain,
  IconHistory as History,
  IconEdit as NewChat,
} from "@tabler/icons-react";
import type { ChatMessage } from "@arcula/shared-types";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AssistantAvatar } from "@/components/ui/assistant-avatar";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useDialogState } from "@/lib/use-dialog-state";
import { useChatThread, useSendChat } from "../api/use-chat";
import { NEW_CONVERSATION, chatConversationReducer } from "@arcula/shared-utils";
import { ChatHistory } from "./chat-history";
import { AssistantMemoryDialog } from "./assistant-memory-dialog";
import { ActionConfirmCard } from "./action-confirm-card";
import { ChatComposer } from "./chat-composer";
import { ChatIntro } from "./chat-intro";
import { ChatMessageBubble } from "./chat-message-bubble";
import { ChatFailedTurn } from "./chat-failed-turn";

interface ChatPanelProps {
  /**
   * A question to prefill the composer with on mount (deep-linked from a feature
   * guide via ?ask=). It is never sent on its own — the user reviews and presses send.
   */
  initialAsk?: string;
}

/** 44px touch targets on phones, the usual 36px from sm. */
const TOOLBAR_BUTTON = "h-11 px-3 sm:h-9";

export function ChatPanel({ initialAsk }: ChatPanelProps = {}) {
  const t = useTranslations("chat");
  const [{ threadId, messages, pendingActions, failedTurn }, dispatch] = useReducer(
    chatConversationReducer,
    NEW_CONVERSATION,
  );
  const [input, setInput] = useState("");
  const panel = useDialogState<{ history: undefined; memory: undefined }>();
  const sendChat = useSendChat();
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastAnswerRef = useRef<HTMLDivElement>(null);
  const shownCount = useRef(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const seededRef = useRef(false);

  // Loading a thread from the history replaces the visible conversation.
  const { data: loadedThread } = useChatThread(threadId);
  useEffect(() => {
    if (!loadedThread) return;
    dispatch({
      type: "threadLoaded",
      messages: loadedThread.messages,
      pendingActions: loadedThread.pendingActions,
    });
  }, [loadedThread]);

  // A new answer is read from its first line, so it scrolls to the top of the
  // answer; jumping to the bottom hid the start of a long one above its
  // proposal cards. The user's own turn, the thinking row and an error go to
  // the bottom, where they appear.
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    const grew = messages.length > shownCount.current;
    shownCount.current = messages.length;
    const answer = lastAnswerRef.current;
    if (grew && messages[messages.length - 1]?.role === "assistant" && answer) {
      container.scrollTo({ top: answer.offsetTop - 8, behavior: "smooth" });
      return;
    }
    container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
  }, [messages, sendChat.isPending, failedTurn]);

  // Prefill the composer with the deep-linked question exactly once (StrictMode
  // double-invoke safe) and hand focus to it. Nothing is sent until the user
  // presses send — a URL alone must never trigger a request on their behalf.
  useEffect(() => {
    if (seededRef.current) return;
    const seeded = initialAsk?.trim();
    if (!seeded || messages.length > 0) return;
    seededRef.current = true;
    setInput(seeded);
    inputRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- decides on the messages of the render the ask arrives with; re-running when they change would seed it into a conversation emptied later
  }, [initialAsk]);

  /** Sends typed text, or `value` (a suggestion, a retry) when given. */
  function send(value?: string) {
    const text = (value ?? input).trim();
    if (!text || sendChat.isPending) return;
    const next: ChatMessage[] = [...messages, { role: "user", content: text }];
    dispatch({ type: "userSent", messages: next });
    if (value === undefined) setInput("");
    // A suggestion chip or the retry button disappears once pressed: focus
    // goes to the composer instead of falling back to the page.
    else inputRef.current?.focus();
    sendChat.mutate(
      { messages: next, threadId: threadId ?? undefined },
      {
        onSuccess: (res) =>
          dispatch({
            type: "answered",
            threadId: res.threadId,
            answer: res.answer,
            pendingActions: res.pendingActions,
          }),
        onError: () => dispatch({ type: "failed", message: t("error") }),
      },
    );
  }

  function startNewChat() {
    dispatch({ type: "newChat" });
    setInput("");
    panel.close("history");
  }

  function openThread(id: string) {
    dispatch({ type: "threadOpened", threadId: id });
    panel.close("history");
  }

  const historyPanel = (
    <div className="space-y-2">
      <Button type="button" variant="outline" size="sm" className="w-full" onClick={startNewChat}>
        <NewChat className="mr-2 h-4 w-4" />
        {t("history.new")}
      </Button>
      <ChatHistory activeThreadId={threadId} onSelect={openThread} />
    </div>
  );

  const lastIndex = messages.length - 1;

  return (
    // Fills the height the page leaves it (see the chat page), so the composer
    // sits at the bottom of the screen and only the conversation scrolls.
    <div className="flex min-h-0 flex-1 gap-4">
      <aside className="hidden w-72 shrink-0 lg:flex lg:flex-col">
        <Card className="min-h-0 flex-1 overflow-y-auto">
          <CardContent className="p-3">{historyPanel}</CardContent>
        </Card>
      </aside>

      <Card className="flex min-h-0 min-w-0 flex-1 flex-col">
        <CardContent className="flex min-h-0 flex-1 flex-col gap-3 p-3 sm:gap-4 sm:p-4">
          <div className="flex items-center justify-between gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className={`${TOOLBAR_BUTTON} lg:hidden`}
              onClick={() => panel.open("history")}
            >
              <History className="mr-1.5 h-4 w-4" />
              {t("history.title")}
            </Button>
            <div className="ml-auto flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={startNewChat}
                className={`${TOOLBAR_BUTTON} lg:hidden`}
                aria-label={t("history.new")}
              >
                <NewChat className="mr-1.5 h-4 w-4" />
                {t("history.newShort")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className={TOOLBAR_BUTTON}
                onClick={() => panel.open("memory")}
              >
                <Brain className="mr-1.5 h-4 w-4" />
                {t("memory.title")}
              </Button>
            </div>
          </div>

          {/* A log region: each new turn is read out once it is added. */}
          <div
            ref={scrollRef}
            role="log"
            aria-live="polite"
            aria-relevant="additions"
            aria-label={t("conversationLabel")}
            className="relative min-h-0 flex-1 space-y-4 overflow-y-auto pr-1"
          >
            {messages.length === 0 && !failedTurn && (
              <ChatIntro onAsk={send} disabled={sendChat.isPending} />
            )}

            {messages.map((m, i) => (
              <ChatMessageBubble
                key={i}
                ref={i === lastIndex && m.role === "assistant" ? lastAnswerRef : undefined}
                message={m}
              />
            ))}

            {failedTurn && (
              <ChatFailedTurn turn={failedTurn} onRetry={send} disabled={sendChat.isPending} />
            )}

            {pendingActions.map((action) => (
              <ActionConfirmCard
                key={action.id}
                action={action}
                onDecided={(decided) => dispatch({ type: "actionDecided", action: decided })}
              />
            ))}

            {sendChat.isPending && (
              <div className="flex gap-2" role="status">
                <AssistantAvatar expression="thinking" size={28} className="mt-0.5" />
                <div className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
                  {t("thinking")}
                  <span className="flex items-center gap-1" aria-hidden>
                    <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/60 motion-safe:animate-pulse" />
                    <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/60 motion-safe:animate-pulse [animation-delay:200ms]" />
                    <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/60 motion-safe:animate-pulse [animation-delay:400ms]" />
                  </span>
                </div>
              </div>
            )}
          </div>

          <ChatComposer
            ref={inputRef}
            value={input}
            onChange={setInput}
            onSubmit={() => send()}
            pending={sendChat.isPending}
          />
        </CardContent>
      </Card>

      <Sheet open={panel.isOpen("history")} onOpenChange={panel.onOpenChange("history")}>
        <SheetContent side="left" className="w-80 overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{t("history.title")}</SheetTitle>
          </SheetHeader>
          <div className="mt-4">{historyPanel}</div>
        </SheetContent>
      </Sheet>

      <AssistantMemoryDialog
        open={panel.isOpen("memory")}
        onOpenChange={panel.onOpenChange("memory")}
      />
    </div>
  );
}
