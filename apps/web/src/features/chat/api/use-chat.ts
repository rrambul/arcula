import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { apiClient } from "@/lib/api-client";
import type {
  ChatMessage,
  ChatResponse,
  ChatThread,
  ChatThreadDetail,
  ProposedAction,
} from "@arcula/shared-types";

/** Query keys touched when a confirmed action writes to the user's finances. */
const WRITE_AFFECTED_KEYS = [
  ["transactions"],
  ["summary"],
  ["credit-card-statements"],
  ["categories"],
  ["funds"],
  ["purchase-wishlist"],
  ["budget-groups"],
];

export const chatThreadsKey = ["chat-threads"] as const;

/** One saved conversation; `chatThreadKey()` with no id matches every thread. */
export const chatThreadKey = (threadId?: string | null) =>
  threadId === undefined ? (["chat-thread"] as const) : (["chat-thread", threadId] as const);

/**
 * Sends the conversation so far to the assistant and returns its answer.
 * A mutation — the chat page owns the message list and appends the reply.
 * Omitting `threadId` starts a new conversation; the reply carries the id back.
 */
export function useSendChat() {
  const locale = useLocale();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ messages, threadId }: { messages: ChatMessage[]; threadId?: string }) =>
      apiClient.post<ChatResponse>(`/chat?locale=${encodeURIComponent(locale)}`, {
        messages,
        threadId,
      }),
    // A failed turn shows up as an apology in the conversation itself, so a
    // toast on top of it would report the same failure twice.
    meta: { suppressErrorToast: true },
    onSuccess: (res) => {
      // The exchange was persisted server-side, so the history list is stale,
      // and so is a cached copy of this thread: reopening it later must show
      // this turn too. Marked stale only, not refetched: the open thread already
      // shows the turn, and a reload landing during the next question would
      // replace the conversation without it.
      void queryClient.invalidateQueries({ queryKey: chatThreadsKey });
      void queryClient.invalidateQueries({
        queryKey: chatThreadKey(res.threadId),
        refetchType: "none",
      });
      void queryClient.invalidateQueries({ queryKey: ["assistant-memories"] });
    },
  });
}

/** The user's saved conversations, newest first. */
export function useChatThreads() {
  return useQuery({
    queryKey: chatThreadsKey,
    queryFn: () => apiClient.get<ChatThread[]>("/chat/threads"),
  });
}

/** One conversation with its full message history. Disabled until a thread is picked. */
export function useChatThread(threadId: string | null) {
  return useQuery({
    queryKey: chatThreadKey(threadId),
    queryFn: () => apiClient.get<ChatThreadDetail>(`/chat/threads/${threadId}`),
    enabled: Boolean(threadId),
  });
}

export function useRenameChatThread() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) =>
      apiClient.patch<ChatThread>(`/chat/threads/${id}`, { title }),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: chatThreadsKey });
      void queryClient.invalidateQueries({ queryKey: chatThreadKey(variables.id) });
    },
  });
}

export function useDeleteChatThread() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/chat/threads/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: chatThreadsKey });
    },
  });
}

/** Actions the assistant is waiting on, across every conversation. */
export function usePendingActions() {
  return useQuery({
    queryKey: ["chat-actions"],
    queryFn: () => apiClient.get<ProposedAction[]>("/chat/actions"),
  });
}

/**
 * Approves a proposed write. Only the id is sent: the payload lives server-side,
 * so there is nothing here that could differ from what the user was shown.
 */
export function useConfirmAction() {
  const locale = useLocale();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiClient.post<ProposedAction>(
        `/chat/actions/${id}/confirm?locale=${encodeURIComponent(locale)}`,
        {},
      ),
    // The approval card shows its own "ask the assistant again" message.
    meta: { suppressErrorToast: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["chat-actions"] });
      // A reopened thread lists only proposals still pending; this one no longer
      // is. Stale only: refetching the open thread now would drop the receipt
      // the card turns into.
      void queryClient.invalidateQueries({ queryKey: chatThreadKey(), refetchType: "none" });
      // The write landed in the user's real data, so every view of it is stale.
      for (const key of WRITE_AFFECTED_KEYS) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
    },
  });
}

export function useRejectAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.post<ProposedAction>(`/chat/actions/${id}/reject`, {}),
    // The approval card shows its own "ask the assistant again" message.
    meta: { suppressErrorToast: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["chat-actions"] });
      void queryClient.invalidateQueries({ queryKey: chatThreadKey(), refetchType: "none" });
    },
  });
}
