import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { renderWithProviders, useMutationStub, useQueryStub } from "../test-utils";

vi.mock("expo-router", () => ({
  router: { push: vi.fn(), replace: vi.fn(), back: vi.fn(), navigate: vi.fn() },
  Redirect: () => null,
}));
vi.mock("@/api/use-finances", () => ({
  useAssistantMemories: vi.fn(),
  useCreateAssistantMemory: vi.fn(),
  useDeleteAssistantMemory: vi.fn(),
}));

import {
  useAssistantMemories,
  useCreateAssistantMemory,
  useDeleteAssistantMemory,
} from "@/api/use-finances";
import AssistantMemoryScreen from "../app/assistant-memory";

const memory = {
  id: "mem-1",
  kind: "GOAL" as const,
  content: "Saving for a trip to Japan",
  sourceThreadId: "t1",
  createdAt: "2026-07-01T00:00:00.000Z",
  updatedAt: "2026-07-01T00:00:00.000Z",
};

const createMemory = useMutationStub();
const deleteMemory = useMutationStub();

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useAssistantMemories).mockReturnValue(useQueryStub([memory]) as never);
  vi.mocked(useCreateAssistantMemory).mockReturnValue(createMemory as never);
  vi.mocked(useDeleteAssistantMemory).mockReturnValue(deleteMemory as never);
});

describe("AssistantMemoryScreen", () => {
  it("lists what the assistant remembers, labelled by type", () => {
    renderWithProviders(<AssistantMemoryScreen />);
    expect(screen.getByText("Saving for a trip to Japan")).toBeTruthy();
    expect(screen.getAllByText("Goal").length).toBeGreaterThan(0);
  });

  it("shows an empty state when nothing is remembered yet", () => {
    vi.mocked(useAssistantMemories).mockReturnValue(useQueryStub([]) as never);
    renderWithProviders(<AssistantMemoryScreen />);
    expect(screen.getByText(/nothing remembered yet/i)).toBeTruthy();
  });

  it("adds a memory with the chosen type", () => {
    renderWithProviders(<AssistantMemoryScreen />);
    fireEvent.click(screen.getByText("Limit"));
    fireEvent.change(screen.getByPlaceholderText(/Saving for a trip to Japan/), {
      target: { value: "Keep dining out under R$600" },
    });
    fireEvent.click(screen.getByText("Remember this"));

    expect(createMemory.mutate).toHaveBeenCalledWith(
      { kind: "CONSTRAINT", content: "Keep dining out under R$600" },
      expect.any(Object),
    );
  });

  it("will not add a memory that is too short to be useful", () => {
    renderWithProviders(<AssistantMemoryScreen />);
    fireEvent.change(screen.getByPlaceholderText(/Saving for a trip to Japan/), {
      target: { value: "hi" },
    });
    fireEvent.click(screen.getByText("Remember this"));
    expect(createMemory.mutate).not.toHaveBeenCalled();
  });

  it("forgets a memory on demand", () => {
    renderWithProviders(<AssistantMemoryScreen />);
    fireEvent.click(screen.getByLabelText("Forget Saving for a trip to Japan"));
    expect(deleteMemory.mutate).toHaveBeenCalledWith("mem-1", expect.anything());
  });
});
