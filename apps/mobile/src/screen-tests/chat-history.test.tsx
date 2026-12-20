import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import {
  renderWithProviders,
  useMutationStub,
  useQueryStub,
  useQueryLoadingStub,
} from "../test-utils";

vi.mock("expo-router", () => ({
  router: { push: vi.fn(), replace: vi.fn(), back: vi.fn(), navigate: vi.fn() },
  Redirect: () => null,
}));
vi.mock("@/api/use-finances", () => ({
  useChatThreads: vi.fn(),
  useDeleteChatThread: vi.fn(),
}));

import { router } from "expo-router";
import { useChatThreads, useDeleteChatThread } from "@/api/use-finances";
import ChatHistoryScreen from "../app/chat-history";

const thread = {
  id: "t1",
  title: "Spending review",
  messageCount: 2,
  lastMessage: "You spent R$1.000.",
  createdAt: "2026-07-01T00:00:00.000Z",
  updatedAt: "2026-07-02T00:00:00.000Z",
};

const deleteThread = useMutationStub();

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useChatThreads).mockReturnValue(useQueryStub([thread]) as never);
  vi.mocked(useDeleteChatThread).mockReturnValue(deleteThread as never);
});

describe("ChatHistoryScreen", () => {
  it("lists saved conversations with a preview of the last message", () => {
    renderWithProviders(<ChatHistoryScreen />);
    expect(screen.getByText("Spending review")).toBeTruthy();
    expect(screen.getByText("You spent R$1.000.")).toBeTruthy();
  });

  it("shows a spinner while loading", () => {
    vi.mocked(useChatThreads).mockReturnValue(useQueryLoadingStub() as never);
    renderWithProviders(<ChatHistoryScreen />);
    expect(screen.queryByText("Spending review")).toBeNull();
  });

  it("shows an empty state when there are no conversations", () => {
    vi.mocked(useChatThreads).mockReturnValue(useQueryStub([]) as never);
    renderWithProviders(<ChatHistoryScreen />);
    expect(screen.getByText(/conversations will show up here/i)).toBeTruthy();
  });

  it("reopens a conversation in the chat screen", () => {
    renderWithProviders(<ChatHistoryScreen />);
    fireEvent.click(screen.getByLabelText("Open Spending review"));
    expect(router.replace).toHaveBeenCalledWith({
      pathname: "/chat",
      params: { threadId: "t1" },
    });
  });

  it("deletes a conversation", () => {
    renderWithProviders(<ChatHistoryScreen />);
    fireEvent.click(screen.getByLabelText("Delete Spending review"));
    expect(deleteThread.mutate).toHaveBeenCalledWith("t1", expect.anything());
  });
});
