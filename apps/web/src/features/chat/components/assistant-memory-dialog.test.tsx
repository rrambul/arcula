import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { AssistantMemoryDialog } from "./assistant-memory-dialog";
import { renderWithUser } from "@/test-utils";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const mockCreate = vi.fn();
const mockCreateMutate = vi.fn();
const mockDelete = vi.fn();
const mockUpdate = vi.fn();

vi.mock("../api/use-assistant-memory", () => ({
  useAssistantMemories: vi.fn(() => ({ data: [], isLoading: false })),
  useCreateAssistantMemory: vi.fn(() => ({
    mutateAsync: mockCreate,
    mutate: mockCreateMutate,
    isPending: false,
  })),
  useUpdateAssistantMemory: vi.fn(() => ({ mutateAsync: mockUpdate, isPending: false })),
  useDeleteAssistantMemory: vi.fn(() => ({ mutateAsync: mockDelete, isPending: false })),
}));

import { useAssistantMemories } from "../api/use-assistant-memory";
const mockUseMemories = vi.mocked(useAssistantMemories);

const memory = {
  id: "mem-1",
  kind: "GOAL" as const,
  content: "Saving for a trip to Japan",
  sourceThreadId: "thread-1",
  createdAt: "2026-07-01T00:00:00.000Z",
  updatedAt: "2026-07-01T00:00:00.000Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  mockCreate.mockResolvedValue(undefined);
  mockDelete.mockResolvedValue(undefined);
  mockUpdate.mockResolvedValue(undefined);
  mockUseMemories.mockReturnValue({ data: [memory], isLoading: false } as any);
});

describe("AssistantMemoryDialog", () => {
  it("lists what the assistant remembers, labelled by type", () => {
    render(<AssistantMemoryDialog open onOpenChange={vi.fn()} />);
    const item = screen.getByText("Saving for a trip to Japan").closest("li");
    expect(item).toBeInTheDocument();
    // "Goal" is also an <option> in the add form, so scope to the memory's own badge.
    expect(within(item!).getByText("Goal")).toBeInTheDocument();
  });

  it("shows an empty state when nothing is remembered yet", () => {
    mockUseMemories.mockReturnValue({ data: [], isLoading: false } as any);
    render(<AssistantMemoryDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText(/nothing remembered yet/i)).toBeInTheDocument();
  });

  it("adds a memory with the chosen type", async () => {
    const { user } = renderWithUser(<AssistantMemoryDialog open onOpenChange={vi.fn()} />);
    await user.selectOptions(screen.getByLabelText(/^type$/i), "CONSTRAINT");
    await user.type(
      screen.getByLabelText(/add something to remember/i),
      "Keep dining out under R$600",
    );
    await user.click(screen.getByRole("button", { name: /remember this/i }));

    await waitFor(() =>
      expect(mockCreate).toHaveBeenCalledWith({
        kind: "CONSTRAINT",
        content: "Keep dining out under R$600",
      }),
    );
  });

  it("will not add a memory that is too short to be useful", async () => {
    const { user } = renderWithUser(<AssistantMemoryDialog open onOpenChange={vi.fn()} />);
    await user.type(screen.getByLabelText(/add something to remember/i), "hi");
    expect(screen.getByRole("button", { name: /remember this/i })).toBeDisabled();
  });

  it("forgets a memory on demand", async () => {
    const { user } = renderWithUser(<AssistantMemoryDialog open onOpenChange={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: /forget this/i }));
    await waitFor(() => expect(mockDelete).toHaveBeenCalledWith("mem-1"));
  });

  it("offers to undo a forget, writing the same fact back", async () => {
    const { user } = renderWithUser(<AssistantMemoryDialog open onOpenChange={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: /forget this/i }));
    await waitFor(() => expect(toast.success).toHaveBeenCalled());

    const options = vi.mocked(toast.success).mock.calls[0]![1] as {
      action: { label: string; onClick: () => void };
    };
    expect(options.action.label).toBe("Undo");
    options.action.onClick();
    expect(mockCreateMutate).toHaveBeenCalledWith({
      kind: "GOAL",
      content: "Saving for a trip to Japan",
    });
  });

  it("edits a memory in place", async () => {
    const { user } = renderWithUser(<AssistantMemoryDialog open onOpenChange={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: /edit this/i }));
    const field = screen.getByLabelText(/edit what arcula remembers/i);
    expect(field).toHaveValue("Saving for a trip to Japan");
    await user.clear(field);
    await user.type(field, "Saving for a trip to Kyoto");
    await user.click(screen.getByRole("button", { name: /^save$/i }));

    await waitFor(() =>
      expect(mockUpdate).toHaveBeenCalledWith({
        id: "mem-1",
        content: "Saving for a trip to Kyoto",
      }),
    );
    await waitFor(() =>
      expect(screen.queryByLabelText(/edit what arcula remembers/i)).not.toBeInTheDocument(),
    );
  });

  it("keeps the typed text when adding a memory fails", async () => {
    mockCreate.mockRejectedValue(new Error("boom"));
    const { user } = renderWithUser(<AssistantMemoryDialog open onOpenChange={vi.fn()} />);
    const field = screen.getByLabelText(/add something to remember/i);
    await user.type(field, "Keep dining out under R$600");
    await user.click(screen.getByRole("button", { name: /remember this/i }));

    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
    // The rejection is caught (no unhandled rejection) and the text stays for a retry.
    expect(field).toHaveValue("Keep dining out under R$600");
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("does not claim a memory was forgotten when the delete fails", async () => {
    mockDelete.mockRejectedValue(new Error("boom"));
    const { user } = renderWithUser(<AssistantMemoryDialog open onOpenChange={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: /forget this/i }));

    await waitFor(() => expect(mockDelete).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
  });
});
