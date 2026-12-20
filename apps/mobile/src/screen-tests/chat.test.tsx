import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import type { ChatResponse } from "@arcula/shared-types";
import { renderWithProviders, useMutationStub } from "../test-utils";

vi.mock("expo-router", () => ({
  router: { push: vi.fn(), replace: vi.fn(), back: vi.fn(), navigate: vi.fn() },
  Redirect: () => null,
  useLocalSearchParams: vi.fn(() => ({})),
}));
vi.mock("@/api/use-finances", () => ({
  useSendChat: vi.fn(),
  useChatThread: vi.fn(),
  useConfirmProposedAction: vi.fn(() => ({
    mutate: vi.fn(),
    mutateAsync: vi.fn(),
    isPending: false,
  })),
  useRejectProposedAction: vi.fn(() => ({
    mutate: vi.fn(),
    mutateAsync: vi.fn(),
    isPending: false,
  })),
}));

import { router, useLocalSearchParams } from "expo-router";
import { useChatThread, useSendChat } from "@/api/use-finances";
import ChatScreen from "../app/chat";

const reply: ChatResponse = {
  answer: "Hello **there**",
  threadId: "t1",
  threadTitle: "Hi",
  pendingActions: [],
};

const sendChat = {
  ...useMutationStub(),
  mutateAsync: vi.fn<
    (vars: {
      messages: Array<{ role: string; content: string }>;
      threadId?: string;
    }) => Promise<typeof reply>
  >(async () => reply),
};

beforeEach(() => {
  vi.clearAllMocks();
  sendChat.mutateAsync.mockResolvedValue(reply);
  vi.mocked(useSendChat).mockReturnValue(sendChat as never);
  vi.mocked(useChatThread).mockReturnValue({ data: undefined } as never);
  vi.mocked(useLocalSearchParams).mockReturnValue({});
});

describe("ChatScreen", () => {
  it("renders the greeting and Arcula", () => {
    renderWithProviders(<ChatScreen />);
    expect(screen.getByText("Assistant")).toBeTruthy();
    expect(screen.getByText(/Ask me anything about your finances/)).toBeTruthy();
    expect(screen.getByText("Arcula")).toBeTruthy();
    expect(screen.getByLabelText("Arcula, your assistant")).toBeTruthy();
  });

  it("renders the 3 suggestion chips initially", () => {
    renderWithProviders(<ChatScreen />);
    expect(screen.getByText("What can you help me with?")).toBeTruthy();
    expect(screen.getByText("What are my biggest expenses this month?")).toBeTruthy();
    expect(screen.getByText("How am I doing against my budgets?")).toBeTruthy();
  });

  it("sends the question when a suggestion chip is pressed", async () => {
    renderWithProviders(<ChatScreen />);
    fireEvent.click(screen.getByText("What can you help me with?"));
    expect(sendChat.mutateAsync).toHaveBeenCalledWith({
      messages: [{ role: "user", content: "What can you help me with?" }],
      threadId: undefined,
    });
    // chips disappear once the conversation grows past the greeting
    await waitFor(() =>
      expect(screen.queryByText("How am I doing against my budgets?")).toBeNull(),
    );
  });

  it("renders the assistant reply as markdown (bold text)", async () => {
    renderWithProviders(<ChatScreen />);
    fireEvent.change(screen.getByPlaceholderText("Ask a question…"), {
      target: { value: "How much did I spend?" },
    });
    fireEvent.click(screen.getByText("Send"));
    const lastCall = sendChat.mutateAsync.mock.calls.at(-1)![0];
    // The local greeting is never sent to the API — only what the user actually typed.
    expect(lastCall.messages).toEqual([{ role: "user", content: "How much did I spend?" }]);
    // markdown strips the ** and renders "there" as a bold span
    await waitFor(() => expect(screen.getByText("there")).toBeTruthy());
    expect(screen.queryByText("Hello **there**")).toBeNull();
  });

  it("auto-sends the deep-link ask param once on mount", async () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ ask: "What are my biggest expenses?" });
    renderWithProviders(<ChatScreen />);
    await waitFor(() =>
      expect(sendChat.mutateAsync).toHaveBeenCalledWith({
        messages: [{ role: "user", content: "What are my biggest expenses?" }],
        threadId: undefined,
      }),
    );
    expect(sendChat.mutateAsync).toHaveBeenCalledTimes(1);
  });

  it("shows a failed turn with a retry that sends the same question once", async () => {
    sendChat.mutateAsync.mockRejectedValueOnce(new Error("Network down"));
    renderWithProviders(<ChatScreen />);
    fireEvent.change(screen.getByPlaceholderText("Ask a question…"), {
      target: { value: "How much did I spend?" },
    });
    fireEvent.click(screen.getByText("Send"));
    await waitFor(() => expect(screen.getByText("Network down")).toBeTruthy());

    fireEvent.click(screen.getByText("Try again"));
    await waitFor(() => expect(sendChat.mutateAsync).toHaveBeenCalledTimes(2));
    // The error never goes back to the model, and the question is not doubled.
    expect(sendChat.mutateAsync.mock.calls.at(-1)![0].messages).toEqual([
      { role: "user", content: "How much did I spend?" },
    ]);
  });

  it("carries the thread id into the next turn", async () => {
    renderWithProviders(<ChatScreen />);
    const input = screen.getByPlaceholderText("Ask a question…");

    fireEvent.change(input, { target: { value: "first" } });
    fireEvent.click(screen.getByText("Send"));
    await waitFor(() => expect(screen.getByText("there")).toBeTruthy());

    fireEvent.change(input, { target: { value: "second" } });
    fireEvent.click(screen.getByText("Send"));

    await waitFor(() =>
      expect(sendChat.mutateAsync).toHaveBeenLastCalledWith(
        expect.objectContaining({ threadId: "t1" }),
      ),
    );
  });

  it("renders the messages of a thread opened from the history", async () => {
    vi.mocked(useLocalSearchParams).mockReturnValue({ threadId: "t9" });
    vi.mocked(useChatThread).mockReturnValue({
      data: {
        id: "t9",
        title: "Older chat",
        messages: [
          { role: "user", content: "what did I spend on food?" },
          { role: "assistant", content: "R$800 last month." },
        ],
      },
    } as never);
    renderWithProviders(<ChatScreen />);
    await waitFor(() => expect(screen.getByText("R$800 last month.")).toBeTruthy());
    expect(screen.getByText("what did I spend on food?")).toBeTruthy();
  });

  it("starting a new conversation clears the transcript and the thread id", async () => {
    renderWithProviders(<ChatScreen />);
    fireEvent.change(screen.getByPlaceholderText("Ask a question…"), {
      target: { value: "hello" },
    });
    fireEvent.click(screen.getByText("Send"));
    await waitFor(() => expect(screen.getByText("there")).toBeTruthy());

    fireEvent.click(screen.getByText("New"));
    expect(screen.queryByText("there")).toBeNull();

    fireEvent.change(screen.getByPlaceholderText("Ask a question…"), {
      target: { value: "fresh" },
    });
    fireEvent.click(screen.getByText("Send"));
    expect(sendChat.mutateAsync).toHaveBeenLastCalledWith(
      expect.objectContaining({ threadId: undefined }),
    );
  });

  it("opens the history and memory screens from the toolbar", () => {
    renderWithProviders(<ChatScreen />);
    fireEvent.click(screen.getByText("History"));
    expect(router.push).toHaveBeenCalledWith("/chat-history");
    fireEvent.click(screen.getByText("Memory"));
    expect(router.push).toHaveBeenCalledWith("/assistant-memory");
  });

  it("shows a confirmation card when the assistant proposes a write", async () => {
    sendChat.mutateAsync.mockResolvedValue({
      ...reply,
      pendingActions: [
        {
          id: "action-1",
          kind: "create_transaction",
          summary: "Record expense R$ 12,50 — Coffee",
          fields: [{ key: "amount", value: "R$ 12,50" }],
          status: "PENDING",
          destructive: false,
          writeCount: 1,
          affectedCount: null,
          error: null,
          expiresAt: "2026-07-31T13:00:00.000Z",
          createdAt: "2026-07-31T12:00:00.000Z",
        },
      ],
    });
    renderWithProviders(<ChatScreen />);
    fireEvent.change(screen.getByPlaceholderText("Ask a question…"), {
      target: { value: "add a coffee expense" },
    });
    fireEvent.click(screen.getByText("Send"));

    await waitFor(() => expect(screen.getByText(/nothing has changed yet/i)).toBeTruthy());
  });
});
