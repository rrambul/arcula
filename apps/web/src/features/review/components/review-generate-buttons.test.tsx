import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { renderWithUser } from "@/test-utils";
import { useUiStore } from "@/lib/stores/ui-store";
import { ReviewGenerateButtons } from "./review-generate-buttons";

vi.mock("@/lib/use-persisted-ai", () => ({ usePersistedAiBatch: vi.fn() }));
import { usePersistedAiBatch } from "@/lib/use-persisted-ai";
const mockBatch = vi.mocked(usePersistedAiBatch);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("ReviewGenerateButtons", () => {
  it("offers to generate all five when nothing exists yet", async () => {
    mockBatch.mockReturnValue({ ready: 0, fetching: 0, total: 5 });
    const { user } = renderWithUser(<ReviewGenerateButtons />);
    await user.click(screen.getByRole("button", { name: "Generate all 5" }));
    expect(useUiStore.getState().reviewRequest).toMatchObject({ mode: "missing" });
    expect(screen.queryByRole("button", { name: "Refresh all" })).not.toBeInTheDocument();
  });

  it("generates only what is missing, with refreshing everything as a separate choice", async () => {
    mockBatch.mockReturnValue({ ready: 2, fetching: 0, total: 5 });
    const { user } = renderWithUser(<ReviewGenerateButtons />);
    await user.click(screen.getByRole("button", { name: "Generate the rest" }));
    expect(useUiStore.getState().reviewRequest).toEqual({ count: 1, mode: "missing" });

    await user.click(screen.getByRole("button", { name: "Refresh all" }));
    expect(useUiStore.getState().reviewRequest).toEqual({ count: 2, mode: "all" });
  });

  it("offers only a refresh once all five exist", () => {
    mockBatch.mockReturnValue({ ready: 5, fetching: 0, total: 5 });
    render(<ReviewGenerateButtons />);
    expect(screen.getByRole("button", { name: "Refresh all" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /generate/i })).not.toBeInTheDocument();
  });

  it("shows progress and waits while anything generates", () => {
    mockBatch.mockReturnValue({ ready: 1, fetching: 3, total: 5 });
    render(<ReviewGenerateButtons />);
    const button = screen.getByRole("button", { name: "Generating… 3 left" });
    expect(button).toBeDisabled();
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });
});
