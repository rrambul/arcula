import type { ChatMessage, ProposedAction } from "@arcula/shared-types";

/** The conversation on screen: which saved thread it is, its messages, and what awaits approval. */
export interface ChatConversation {
  threadId: string | null;
  messages: ChatMessage[];
  // Writes the assistant proposed, waiting on the user. Nothing has happened yet.
  pendingActions: ProposedAction[];
  /**
   * The last turn that got no answer: the error to show and the question to
   * send again. Kept out of `messages`, so the apology is never sent back to
   * the model as something the assistant said. Null when the last turn worked.
   */
  failedTurn: { message: string; question: string } | null;
}

export const NEW_CONVERSATION: ChatConversation = {
  threadId: null,
  messages: [],
  pendingActions: [],
  failedTurn: null,
};

export type ChatConversationAction =
  | { type: "threadOpened"; threadId: string }
  | { type: "threadLoaded"; messages: ChatMessage[]; pendingActions?: ProposedAction[] }
  /** The user's turn, as the full message list sent with the request. */
  | { type: "userSent"; messages: ChatMessage[] }
  | { type: "answered"; threadId: string; answer: string; pendingActions?: ProposedAction[] }
  | { type: "failed"; message: string }
  /** A proposal the user confirmed or dismissed, as the server answered it. */
  | { type: "actionDecided"; action: ProposedAction }
  | { type: "newChat" };

export function chatConversationReducer(
  state: ChatConversation,
  action: ChatConversationAction,
): ChatConversation {
  switch (action.type) {
    case "threadOpened":
      return { ...state, threadId: action.threadId, failedTurn: null };
    case "threadLoaded":
      return {
        ...state,
        messages: action.messages,
        // A reopened conversation must resurface anything still awaiting approval,
        // or the proposal would be live with no way to act on it.
        pendingActions: action.pendingActions ?? [],
        failedTurn: null,
      };
    case "userSent":
      return { ...state, messages: action.messages, failedTurn: null };
    case "answered":
      return {
        // A new conversation gets its id here, so the next turn continues the same thread.
        threadId: action.threadId,
        messages: [...state.messages, { role: "assistant", content: action.answer }],
        pendingActions: action.pendingActions ?? [],
        failedTurn: null,
      };
    case "failed": {
      // The question that got no answer leaves the list, so sending it again
      // doesn't put it in the conversation twice.
      const last = state.messages[state.messages.length - 1];
      const unanswered = last?.role === "user" ? last : undefined;
      return {
        ...state,
        messages: unanswered ? state.messages.slice(0, -1) : state.messages,
        failedTurn: { message: action.message, question: unanswered?.content ?? "" },
      };
    }
    case "actionDecided":
      // The decided proposal stays where it was, now as a receipt: a card that
      // still offered Confirm after the write landed would invite a second one.
      return {
        ...state,
        pendingActions: state.pendingActions.map((p) =>
          p.id === action.action.id ? action.action : p,
        ),
      };
    case "newChat":
      return NEW_CONVERSATION;
  }
}
