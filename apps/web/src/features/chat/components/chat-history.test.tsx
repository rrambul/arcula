import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { ChatHistory } from "./chat-history";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const mockRename = vi.fn();
const mockDelete = vi.fn();

vi.mock("../api/use-chat", () => ({
  useChatThreads: vi.fn(() => ({ data: [], isLoading: false })),
  useRenameChatThread: vi.fn(() => ({ mutateAsync: mockRename, isPending: false })),
  useDeleteChatThread: vi.fn(() => ({ mutateAsync: mockDelete, isPending: false })),
}));

import { useChatThreads } from "../api/use-chat";
const mockUseChatThreads = vi.mocked(useChatThreads);

const thread = {
  id: "thread-1",
  title: "Spending review",
  messageCount: 2,
  lastMessage: "You spent R$1.000.",
  createdAt: "2026-07-01T00:00:00.000Z",
  updatedAt: "2026-07-02T00:00:00.000Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  mockRename.mockResolvedValue(undefined);
  mockDelete.mockResolvedValue(undefined);
  mockUseChatThreads.mockReturnValue({ data: [thread], isLoading: false } as any);
});

describe("ChatHistory", () => {
  it("lists saved conversations with a preview of the last message", () => {
    render(<ChatHistory activeThreadId={null} onSelect={vi.fn()} />);
    expect(screen.getByText("Spending review")).toBeInTheDocument();
    // The preview follows the date of the last message.
    expect(screen.getByText(/You spent R\$1\.000\./)).toBeInTheDocument();
    expect(screen.getByText(/^Jul 02 · /)).toBeInTheDocument();
  });

  it("shows an empty state when there are no conversations yet", () => {
    mockUseChatThreads.mockReturnValue({ data: [], isLoading: false } as any);
    render(<ChatHistory activeThreadId={null} onSelect={vi.fn()} />);
    expect(screen.getByText(/conversations will show up here/i)).toBeInTheDocument();
  });

  it("reports the picked thread to the parent", () => {
    const onSelect = vi.fn();
    render(<ChatHistory activeThreadId={null} onSelect={onSelect} />);
    fireEvent.click(screen.getByText("Spending review"));
    expect(onSelect).toHaveBeenCalledWith("thread-1");
  });

  it("renames a conversation through the dialog", async () => {
    render(<ChatHistory activeThreadId="thread-1" onSelect={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /rename conversation/i }));

    const field = screen.getByLabelText(/conversation name/i);
    expect(field).toHaveValue("Spending review");
    fireEvent.change(field, { target: { value: "Japan trip" } });
    fireEvent.click(screen.getByRole("button", { name: /^save$/i }));

    await waitFor(() =>
      expect(mockRename).toHaveBeenCalledWith({ id: "thread-1", title: "Japan trip" }),
    );
  });

  it("cancelling the rename leaves the conversation untouched", () => {
    render(<ChatHistory activeThreadId="thread-1" onSelect={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /rename conversation/i }));
    fireEvent.change(screen.getByLabelText(/conversation name/i), {
      target: { value: "Discarded" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^cancel$/i }));

    expect(mockRename).not.toHaveBeenCalled();
    expect(screen.queryByLabelText(/conversation name/i)).not.toBeInTheDocument();
  });

  it("cancelling the delete keeps the conversation", () => {
    render(<ChatHistory activeThreadId="thread-1" onSelect={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /delete conversation/i }));
    fireEvent.click(screen.getByRole("button", { name: /^cancel$/i }));

    expect(mockDelete).not.toHaveBeenCalled();
    expect(screen.queryByText(/can't be undone/i)).not.toBeInTheDocument();
  });

  it("asks for confirmation before deleting a conversation", async () => {
    render(<ChatHistory activeThreadId="thread-1" onSelect={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /delete conversation/i }));

    expect(screen.getByText(/can't be undone/i)).toBeInTheDocument();
    expect(mockDelete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /^delete$/i }));
    await waitFor(() => expect(mockDelete).toHaveBeenCalledWith("thread-1"));
  });

  it("keeps the rename dialog open when the rename fails", async () => {
    mockRename.mockRejectedValue(new Error("boom"));
    render(<ChatHistory activeThreadId="thread-1" onSelect={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /rename conversation/i }));
    fireEvent.change(screen.getByLabelText(/conversation name/i), {
      target: { value: "Japan trip" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^save$/i }));

    await waitFor(() => expect(mockRename).toHaveBeenCalled());
    // The rejection is caught (no unhandled rejection) and the user can retry.
    expect(screen.getByLabelText(/conversation name/i)).toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("keeps the delete confirmation open when the delete fails", async () => {
    mockDelete.mockRejectedValue(new Error("boom"));
    render(<ChatHistory activeThreadId="thread-1" onSelect={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /delete conversation/i }));
    fireEvent.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => expect(mockDelete).toHaveBeenCalled());
    expect(screen.getByText(/can't be undone/i)).toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();
  });
});
