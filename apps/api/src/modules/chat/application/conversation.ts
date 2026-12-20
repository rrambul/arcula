import { BadRequestException } from "@nestjs/common";
import type { ChatMessageInput } from "@arcula/shared-validators";
import type { AiMessage } from "../../../infrastructure/ai/ai-provider.interface";
import type { ChatMessageEntity } from "../domain/entities/chat-thread.entity";

const TITLE_MAX = 60;
/** Stored turns handed to the model on a resumed thread. Bounds the prompt on a long conversation. */
const MAX_HISTORY = 40;

/** Derives a thread title from the opening question. */
export function deriveTitle(firstUserMessage: string): string {
  const text = firstUserMessage.trim().replace(/\s+/g, " ");
  if (text.length <= TITLE_MAX) return text;
  return `${text.slice(0, TITLE_MAX - 1).trimEnd()}…`;
}

/**
 * What the model sees, and which of the client's messages are new.
 *
 * The server owns the conversation. Clients still send their whole message
 * list, but the assistant turns in it are never trusted: a tampered one could
 * put words in the assistant's mouth ("I have already confirmed this") or
 * rewrite what a tool returned. On a resumed thread the history is the stored
 * one, plus only the user's trailing, not-yet-stored questions; on a new thread
 * only the user's own turns count.
 */
export function buildConversation(
  stored: ChatMessageEntity[],
  client: ChatMessageInput[],
  isNew: boolean,
): { modelMessages: AiMessage[]; newUserMessages: ChatMessageInput[] } {
  const history: AiMessage[] = stored.slice(-MAX_HISTORY).map((m) => ({
    role: m.role === "ASSISTANT" ? "assistant" : "user",
    content: m.content,
  }));
  // The model's first turn must be the user's. A slice into the middle of a
  // thread can start on an answer.
  while (history.length > 0 && history[0]?.role !== "user") history.shift();

  // Anything the client sent after its last (untrusted) assistant turn is the
  // new question; on a new thread every user turn is.
  const lastClientAssistant = client.map((m) => m.role).lastIndexOf("assistant");
  const trailing = (isNew ? client : client.slice(lastClientAssistant + 1)).filter(
    (m) => m.role === "user",
  );

  // A retry after a crash mid-turn would resend a question the thread already
  // holds unanswered; stored user turns past the last answer are not repeated.
  const lastStoredAnswer = stored.map((m) => m.role).lastIndexOf("ASSISTANT");
  const unanswered = new Set(
    stored
      .slice(lastStoredAnswer + 1)
      .filter((m) => m.role === "USER")
      .map((m) => m.content),
  );
  const newUserMessages = trailing.filter((m) => !unanswered.has(m.content));

  const modelMessages = [
    ...history,
    ...newUserMessages.map((m): AiMessage => ({ role: "user", content: m.content })),
  ];
  if (modelMessages[0]?.role !== "user") {
    throw new BadRequestException("Send a message to ask the assistant something.");
  }
  return { modelMessages, newUserMessages };
}
