import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { CopyMonthDialog } from "./transaction-copy-month-dialog";
import { apiClient } from "@/lib/api-client";
import { createQueryWrapper } from "@/test-utils";

vi.mock("@/lib/api-client", () => ({
  apiClient: { post: vi.fn() },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

beforeEach(() => vi.clearAllMocks());

function renderDialog(onClose = vi.fn()) {
  render(<CopyMonthDialog open fromMonth="2026-06" toMonth="2026-07" onClose={onClose} />, {
    wrapper: createQueryWrapper(),
  });
  return onClose;
}

describe("CopyMonthDialog", () => {
  it("copies into the next month, closes and reports the counts", async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.post).mockResolvedValue({ copied: 3, skipped: 1 });
    const onClose = renderDialog();

    await user.click(screen.getByRole("button", { name: "Copy" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(apiClient.post).toHaveBeenCalledWith("/transactions/copy-month", {
      fromMonth: "2026-06",
      toMonth: "2026-07",
    });
    expect(toast.success).toHaveBeenCalledWith("3 copied, 1 skipped");
  });

  it("stays open on failure without an unhandled rejection or its own error toast", async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.post).mockRejectedValue(new Error("boom"));
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    try {
      const onClose = renderDialog();

      await user.click(screen.getByRole("button", { name: "Copy" }));

      await waitFor(() => expect(apiClient.post).toHaveBeenCalled());
      // Let the rejected promise settle so a missing catch would surface.
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(unhandled).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
      expect(toast.success).not.toHaveBeenCalled();
      // The global MutationCache handler owns the error toast.
      expect(toast.error).not.toHaveBeenCalled();
      expect(screen.getByRole("button", { name: "Copy" })).toBeInTheDocument();
    } finally {
      process.off("unhandledRejection", unhandled);
    }
  });
});
