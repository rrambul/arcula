import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import {
  useSendChat,
  useChatThreads,
  useChatThread,
  useRenameChatThread,
  useDeleteChatThread,
  useConfirmAction,
  useRejectAction,
} from "./use-chat";
import * as apiClientModule from "@/lib/api-client";
import { createQueryWrapper } from "@/test-utils";
import { renderMutationHook } from "@/test-utils/invalidation";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

beforeEach(() => vi.clearAllMocks());

const answer = { answer: "You spent R$1.000.", threadId: "thread-1", threadTitle: "Spending" };

describe("useSendChat", () => {
  it("posts the message history with the locale and returns the answer", async () => {
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue(answer);
    const { result } = renderHook(() => useSendChat(), { wrapper: createQueryWrapper() });
    const messages = [{ role: "user" as const, content: "How much did I spend?" }];
    result.current.mutate({ messages });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(answer);
    expect(apiClientModule.apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining("/chat?locale="),
      { messages, threadId: undefined },
    );
  });

  it("sends the thread id when continuing a conversation", async () => {
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue(answer);
    const { result } = renderHook(() => useSendChat(), { wrapper: createQueryWrapper() });
    const messages = [{ role: "user" as const, content: "and now?" }];
    result.current.mutate({ messages, threadId: "thread-1" });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.post).toHaveBeenCalledWith(expect.any(String), {
      messages,
      threadId: "thread-1",
    });
  });
});

describe("useChatThreads", () => {
  it("fetches the saved conversations", async () => {
    const threads = [
      {
        id: "thread-1",
        title: "Spending",
        messageCount: 2,
        lastMessage: "You spent R$1.000.",
        createdAt: "2026-07-01T00:00:00.000Z",
        updatedAt: "2026-07-02T00:00:00.000Z",
      },
    ];
    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue(threads);
    const { result } = renderHook(() => useChatThreads(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(threads);
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith("/chat/threads");
  });
});

describe("useChatThread", () => {
  it("stays idle until a thread is picked", () => {
    const { result } = renderHook(() => useChatThread(null), { wrapper: createQueryWrapper() });
    expect(result.current.fetchStatus).toBe("idle");
    expect(apiClientModule.apiClient.get).not.toHaveBeenCalled();
  });

  it("fetches the picked thread with its messages", async () => {
    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue({ id: "thread-1", messages: [] });
    const { result } = renderHook(() => useChatThread("thread-1"), {
      wrapper: createQueryWrapper(),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith("/chat/threads/thread-1");
  });
});

describe("useRenameChatThread", () => {
  it("patches the thread title", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({ id: "thread-1" });
    const { result } = renderHook(() => useRenameChatThread(), { wrapper: createQueryWrapper() });
    result.current.mutate({ id: "thread-1", title: "Japan trip" });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.patch).toHaveBeenCalledWith("/chat/threads/thread-1", {
      title: "Japan trip",
    });
  });
});

describe("useDeleteChatThread", () => {
  it("deletes the thread", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockResolvedValue(undefined);
    const { result } = renderHook(() => useDeleteChatThread(), { wrapper: createQueryWrapper() });
    result.current.mutate("thread-1");
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.delete).toHaveBeenCalledWith("/chat/threads/thread-1");
  });
});

describe("thread cache", () => {
  // Reopening a thread within the staleTime used to show the cached copy
  // without the latest turns, and confirmed proposals as still pending.
  it.each([
    ["useSendChat", () => useSendChat(), { messages: [] }, answer],
    ["useConfirmAction", () => useConfirmAction(), "action-1", { status: "CONFIRMED" }],
    ["useRejectAction", () => useRejectAction(), "action-1", { status: "REJECTED" }],
  ] as const)("%s marks the cached thread stale", async (_name, hook, variables, response) => {
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue(response);
    const { result, queryClient, wasInvalidated } = renderMutationHook(
      hook as () => { mutate: (v: unknown) => void },
    );
    queryClient.setQueryData(["chat-thread", "thread-1"], { id: "thread-1", messages: [] });
    result.current.mutate(variables);
    await waitFor(() => expect(wasInvalidated(["chat-thread", "thread-1"])).toBe(true));
  });
});

describe("error toasts", () => {
  // Each of these failures already has its own message where the user is
  // looking (a reply bubble, the approval card), so the global toast must
  // stay quiet or the user is told twice.
  it.each([
    ["useSendChat", () => useSendChat(), { messages: [] }],
    ["useConfirmAction", () => useConfirmAction(), "action-1"],
    ["useRejectAction", () => useRejectAction(), "action-1"],
  ] as const)("%s opts out of the global error toast", (_name, hook, variables) => {
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue({});
    const { result, queryClient } = renderMutationHook(
      hook as () => { mutate: (v: unknown) => void },
    );
    result.current.mutate(variables);
    expect(queryClient.getMutationCache().getAll()[0]?.meta?.suppressErrorToast).toBe(true);
  });
});
