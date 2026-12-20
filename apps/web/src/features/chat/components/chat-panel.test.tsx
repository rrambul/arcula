import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ChatPanel } from "./chat-panel";

const mockMutate = vi.fn();
const mockConfirm = vi.fn();
vi.mock("../api/use-chat", () => ({
  useSendChat: vi.fn(() => ({ mutate: mockMutate, isPending: false })),
  useChatThread: vi.fn(() => ({ data: undefined })),
  useChatThreads: vi.fn(() => ({ data: [], isLoading: false })),
  useRenameChatThread: vi.fn(() => ({ mutateAsync: vi.fn(), isPending: false })),
  useDeleteChatThread: vi.fn(() => ({ mutateAsync: vi.fn(), isPending: false })),
  useConfirmAction: vi.fn(() => ({ mutateAsync: mockConfirm, isPending: false })),
  useRejectAction: vi.fn(() => ({ mutateAsync: vi.fn(), isPending: false })),
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock("../api/use-assistant-memory", () => ({
  useAssistantMemories: vi.fn(() => ({ data: [], isLoading: false })),
  useCreateAssistantMemory: vi.fn(() => ({ mutateAsync: vi.fn(), isPending: false })),
  useUpdateAssistantMemory: vi.fn(() => ({ mutateAsync: vi.fn(), isPending: false })),
  useDeleteAssistantMemory: vi.fn(() => ({ mutateAsync: vi.fn(), isPending: false })),
}));

import { useSendChat, useChatThread } from "../api/use-chat";
const mockUseSendChat = vi.mocked(useSendChat);
const mockUseChatThread = vi.mocked(useChatThread);

beforeEach(() => {
  vi.clearAllMocks();
  mockUseSendChat.mockReturnValue({ mutate: mockMutate, isPending: false } as any);
  mockUseChatThread.mockReturnValue({ data: undefined } as any);
});

describe("ChatPanel", () => {
  it("shows the empty state with suggestions", () => {
    render(<ChatPanel />);
    expect(screen.getByText(/your finance assistant/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /how much can i still spend this month/i }),
    ).toBeInTheDocument();
  });

  it("sends a message and renders the user bubble", () => {
    render(<ChatPanel />);
    fireEvent.change(screen.getByLabelText(/ask about your finances/i), {
      target: { value: "How much did I spend?" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send/i }));
    expect(screen.getByText("How much did I spend?")).toBeInTheDocument();
    expect(mockMutate).toHaveBeenCalledWith(
      { messages: [{ role: "user", content: "How much did I spend?" }], threadId: undefined },
      expect.any(Object),
    );
  });

  it("renders the assistant answer on success", async () => {
    mockMutate.mockImplementation((_msgs, opts) =>
      opts.onSuccess({
        answer: "You spent R$1.000.",
        threadId: "thread-1",
        threadTitle: "t",
        pendingActions: [],
      }),
    );
    render(<ChatPanel />);
    fireEvent.change(screen.getByLabelText(/ask about your finances/i), {
      target: { value: "spend?" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send/i }));
    await waitFor(() => expect(screen.getByText("You spent R$1.000.")).toBeInTheDocument());
  });

  it("renders markdown in the assistant answer as formatted HTML", async () => {
    mockMutate.mockImplementation((_msgs, opts) =>
      opts.onSuccess({
        answer: "Your **top** category:\n\n- Food\n- Rent",
        threadId: "thread-1",
        threadTitle: "t",
        pendingActions: [],
      }),
    );
    render(<ChatPanel />);
    fireEvent.change(screen.getByLabelText(/ask about your finances/i), {
      target: { value: "categories?" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send/i }));

    // "**top**" becomes a <strong>, list items become <li> — not literal markdown.
    await waitFor(() => expect(screen.getByText("top").tagName).toBe("STRONG"));
    expect(screen.getByText("Food").closest("li")).toBeInTheDocument();
    expect(screen.getByText("Rent").closest("li")).toBeInTheDocument();
  });

  it("clicking a suggestion sends it immediately", () => {
    render(<ChatPanel />);
    fireEvent.click(screen.getByRole("button", { name: /biggest expenses this year/i }));
    expect(mockMutate).toHaveBeenCalledWith(
      {
        messages: [{ role: "user", content: "What are my biggest expenses this year?" }],
        threadId: undefined,
      },
      expect.any(Object),
    );
    // input stays empty since the suggestion was sent, not just filled
    expect(screen.getByLabelText(/ask about your finances/i)).toHaveValue("");
  });

  it("shows a thinking indicator while pending", () => {
    mockUseSendChat.mockReturnValue({ mutate: mockMutate, isPending: true } as any);
    render(<ChatPanel />);
    expect(screen.getByText(/thinking/i)).toBeInTheDocument();
  });

  it("prefills the composer with initialAsk and focuses it, without sending", () => {
    render(<ChatPanel initialAsk="How much did I spend last month?" />);
    const input = screen.getByRole("textbox", { name: /ask about your finances/i });
    expect(input).toHaveValue("How much did I spend last month?");
    expect(input).toHaveFocus();
    expect(mockMutate).not.toHaveBeenCalled();
    // Still the empty state: nothing was posted on the user's behalf.
    expect(screen.getByText(/your finance assistant/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /send/i })).not.toBeDisabled();
  });

  it("sends the prefilled question only when the user presses send", () => {
    render(<ChatPanel initialAsk="How much did I spend last month?" />);
    fireEvent.click(screen.getByRole("button", { name: /send/i }));
    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate).toHaveBeenCalledWith(
      {
        messages: [{ role: "user", content: "How much did I spend last month?" }],
        threadId: undefined,
      },
      expect.any(Object),
    );
  });

  it("lets the user edit the prefilled question before sending", () => {
    render(<ChatPanel initialAsk="How much did I spend last month?" />);
    const input = screen.getByRole("textbox", { name: /ask about your finances/i });
    fireEvent.change(input, { target: { value: "How much did I spend on food?" } });
    fireEvent.click(screen.getByRole("button", { name: /send/i }));
    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: [{ role: "user", content: "How much did I spend on food?" }],
      }),
      expect.any(Object),
    );
  });

  it("does not re-seed the composer on rerender once the user cleared it", () => {
    const { rerender } = render(<ChatPanel initialAsk="How much did I spend last month?" />);
    const input = screen.getByRole("textbox", { name: /ask about your finances/i });
    fireEvent.change(input, { target: { value: "" } });
    rerender(<ChatPanel initialAsk="How much did I spend last month?" />);
    expect(input).toHaveValue("");
    expect(mockMutate).not.toHaveBeenCalled();
  });

  it("leaves the composer empty when initialAsk is blank or missing", () => {
    render(<ChatPanel initialAsk="   " />);
    expect(screen.getByRole("textbox", { name: /ask about your finances/i })).toHaveValue("");
    expect(mockMutate).not.toHaveBeenCalled();
  });

  it("opens the memory manager from the toolbar", async () => {
    render(<ChatPanel />);
    fireEvent.click(screen.getByRole("button", { name: /^memory$/i }));
    await waitFor(() =>
      expect(screen.getByText(/what arcula remembers about you/i)).toBeInTheDocument(),
    );
  });

  it("opens the history sheet from the toolbar", async () => {
    render(<ChatPanel />);
    fireEvent.click(screen.getByRole("button", { name: /^history$/i }));
    await waitFor(() => expect(screen.getByRole("dialog")).toBeInTheDocument());
  });

  it("carries the thread id into the next turn so the conversation continues", async () => {
    mockMutate.mockImplementation((_vars, opts) =>
      opts.onSuccess({
        answer: "First answer.",
        threadId: "thread-9",
        threadTitle: "t",
        pendingActions: [],
      }),
    );
    render(<ChatPanel />);
    const input = screen.getByLabelText(/ask about your finances/i);

    fireEvent.change(input, { target: { value: "first" } });
    fireEvent.click(screen.getByRole("button", { name: /send/i }));
    await waitFor(() => expect(screen.getByText("First answer.")).toBeInTheDocument());

    fireEvent.change(input, { target: { value: "second" } });
    fireEvent.click(screen.getByRole("button", { name: /send/i }));

    expect(mockMutate).toHaveBeenLastCalledWith(
      expect.objectContaining({ threadId: "thread-9" }),
      expect.any(Object),
    );
  });

  it("renders the messages of a thread opened from the history", async () => {
    mockUseChatThread.mockReturnValue({
      data: {
        id: "thread-1",
        title: "Older chat",
        messages: [
          { role: "user", content: "what did I spend on food?" },
          { role: "assistant", content: "R$800 last month." },
        ],
      },
    } as any);
    render(<ChatPanel />);
    await waitFor(() => expect(screen.getByText("R$800 last month.")).toBeInTheDocument());
    expect(screen.getByText("what did I spend on food?")).toBeInTheDocument();
  });

  it("starting a new conversation clears the transcript and the thread id", async () => {
    mockMutate.mockImplementation((_vars, opts) =>
      opts.onSuccess({
        answer: "An answer.",
        threadId: "thread-9",
        threadTitle: "t",
        pendingActions: [],
      }),
    );
    render(<ChatPanel />);
    fireEvent.change(screen.getByLabelText(/ask about your finances/i), {
      target: { value: "hello" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send/i }));
    await waitFor(() => expect(screen.getByText("An answer.")).toBeInTheDocument());

    fireEvent.click(screen.getAllByRole("button", { name: /new conversation/i })[0]!);

    expect(screen.queryByText("An answer.")).not.toBeInTheDocument();
    expect(screen.getByText(/your finance assistant/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/ask about your finances/i), {
      target: { value: "fresh start" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send/i }));
    expect(mockMutate).toHaveBeenLastCalledWith(
      expect.objectContaining({ threadId: undefined }),
      expect.any(Object),
    );
  });

  it("keeps a failed turn out of the conversation and sends the same question again on retry", async () => {
    mockMutate.mockImplementationOnce((_vars, opts) => opts.onError(new Error("boom")));
    render(<ChatPanel />);
    fireEvent.change(screen.getByLabelText(/ask about your finances/i), {
      target: { value: "spend?" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send/i }));

    expect(screen.getByRole("alert")).toHaveTextContent(/couldn't answer that/i);
    // The question stays on screen, dimmed, but is not part of the next request twice.
    expect(screen.getByText("spend?")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(mockMutate).toHaveBeenLastCalledWith(
      { messages: [{ role: "user", content: "spend?" }], threadId: undefined },
      expect.any(Object),
    );
  });

  it("announces new turns through a log region", () => {
    render(<ChatPanel />);
    const log = screen.getByRole("log");
    expect(log).toHaveAttribute("aria-live", "polite");
  });

  it("keeps the composer usable while the assistant thinks, sending only once it answers", () => {
    mockUseSendChat.mockReturnValue({ mutate: mockMutate, isPending: true } as any);
    render(<ChatPanel />);
    const input = screen.getByLabelText(/ask about your finances/i);
    expect(input).not.toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent(/thinking/i);
    fireEvent.change(input, { target: { value: "next one" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(mockMutate).not.toHaveBeenCalled();
    expect(input).toHaveValue("next one");
  });

  it("sends on Enter and keeps Shift+Enter for a new line", () => {
    render(<ChatPanel />);
    const input = screen.getByLabelText(/ask about your finances/i);
    fireEvent.change(input, { target: { value: "first line" } });
    fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
    expect(mockMutate).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: "Enter" });
    expect(mockMutate).toHaveBeenCalledTimes(1);
  });

  describe("proposed writes", () => {
    const action = {
      id: "action-1",
      kind: "create_transaction",
      summary: "Record expense R$ 12,50 — Coffee",
      fields: [{ key: "amount", value: "R$ 12,50" }],
      status: "PENDING" as const,
      destructive: false,
      writeCount: 1,
      affectedCount: null,
      error: null,
      expiresAt: "2026-07-31T13:00:00.000Z",
      createdAt: "2026-07-31T12:00:00.000Z",
    };

    it("shows a confirmation card when the assistant proposes a write", async () => {
      mockMutate.mockImplementation((_vars, opts) =>
        opts.onSuccess({
          answer: "I can add that for you.",
          threadId: "thread-1",
          threadTitle: "t",
          pendingActions: [action],
        }),
      );
      render(<ChatPanel />);
      fireEvent.change(screen.getByLabelText(/ask about your finances/i), {
        target: { value: "add a coffee expense" },
      });
      fireEvent.click(screen.getByRole("button", { name: /send/i }));

      await waitFor(() => expect(screen.getByTestId("action-confirm-card")).toBeInTheDocument());
      expect(screen.getByText(/nothing has changed yet/i)).toBeInTheDocument();
    });

    it("turns a confirmed proposal into a receipt with no buttons left", async () => {
      mockConfirm.mockResolvedValue({ ...action, status: "CONFIRMED" });
      mockMutate.mockImplementation((_vars, opts) =>
        opts.onSuccess({
          answer: "I can add that for you.",
          threadId: "thread-1",
          threadTitle: "t",
          pendingActions: [action],
        }),
      );
      render(<ChatPanel />);
      fireEvent.change(screen.getByLabelText(/ask about your finances/i), {
        target: { value: "add a coffee expense" },
      });
      fireEvent.click(screen.getByRole("button", { name: /send/i }));
      await waitFor(() => expect(screen.getByTestId("action-confirm-card")).toBeInTheDocument());

      fireEvent.click(screen.getByRole("button", { name: /^confirm$/i }));
      await waitFor(() =>
        expect(screen.queryByTestId("action-confirm-card")).not.toBeInTheDocument(),
      );
      expect(screen.queryByText(/nothing has changed yet/i)).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /^confirm$/i })).not.toBeInTheDocument();
      expect(screen.getByText("Done")).toBeInTheDocument();
    });

    it("resurfaces a still-pending write when an old conversation is reopened", async () => {
      mockUseChatThread.mockReturnValue({
        data: {
          id: "thread-1",
          title: "Older chat",
          messages: [{ role: "user", content: "add a coffee expense" }],
          pendingActions: [action],
        },
      } as any);
      render(<ChatPanel />);
      await waitFor(() => expect(screen.getByTestId("action-confirm-card")).toBeInTheDocument());
    });

    it("drops pending cards when a new conversation is started", async () => {
      mockMutate.mockImplementation((_vars, opts) =>
        opts.onSuccess({
          answer: "ok",
          threadId: "thread-1",
          threadTitle: "t",
          pendingActions: [action],
        }),
      );
      render(<ChatPanel />);
      fireEvent.change(screen.getByLabelText(/ask about your finances/i), {
        target: { value: "add it" },
      });
      fireEvent.click(screen.getByRole("button", { name: /send/i }));
      await waitFor(() => expect(screen.getByTestId("action-confirm-card")).toBeInTheDocument());

      fireEvent.click(screen.getAllByRole("button", { name: /new conversation/i })[0]!);
      expect(screen.queryByTestId("action-confirm-card")).not.toBeInTheDocument();
    });
  });
});
