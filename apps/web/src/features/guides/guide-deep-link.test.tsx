import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { GuideDeepLink } from "./guide-deep-link";
import { track } from "@/lib/analytics";

vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

const mockReplace = vi.fn();
let searchString = "";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: vi.fn() }),
  usePathname: () => "/transactions",
  useSearchParams: () => new URLSearchParams(searchString),
}));

describe("GuideDeepLink", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    searchString = "";
  });

  it("renders the guide dialog when ?guide names a valid key", () => {
    searchString = "guide=transactions";
    render(<GuideDeepLink />);
    expect(screen.getByText("Transactions")).toBeInTheDocument();
    expect(screen.getByText(/Your monthly ledger of income and expenses/i)).toBeInTheDocument();
  });

  // The Learn hub opens every guide through ?guide=; its check marks and the
  // "explored every guide" banner read this seen-set.
  it("marks a deep-linked guide as seen and tracks where it was opened from", () => {
    searchString = "guide=transactions";
    render(<GuideDeepLink />);
    expect(JSON.parse(localStorage.getItem("arcula:guides:seen") ?? "[]")).toContain(
      "transactions",
    );
    expect(track).toHaveBeenCalledWith("guide_opened", {
      feature: "transactions",
      source: "deep_link",
    });
  });

  it("marks nothing for an unknown guide key", () => {
    searchString = "guide=not-a-real-guide";
    render(<GuideDeepLink />);
    expect(localStorage.getItem("arcula:guides:seen")).toBeNull();
    expect(track).not.toHaveBeenCalled();
  });

  it("renders nothing when the guide param is absent", () => {
    searchString = "";
    const { container } = render(<GuideDeepLink />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing for an unknown guide key", () => {
    searchString = "guide=not-a-real-guide";
    const { container } = render(<GuideDeepLink />);
    expect(container).toBeEmptyDOMElement();
  });

  describe("closing the dialog", () => {
    function closeDialog() {
      fireEvent.click(screen.getByRole("button", { name: /close/i }));
    }

    it("strips only the guide param, leaving the month the user was browsing", () => {
      searchString = "month=2026-03&guide=transactions";
      render(<GuideDeepLink />);

      closeDialog();

      expect(mockReplace).toHaveBeenCalledWith("/transactions?month=2026-03", {
        scroll: false,
      });
    });

    it("keeps every other param, not just the first one", () => {
      searchString = "month=2026-03&guide=transactions&type=EXPENSE&status=PLANNED";
      render(<GuideDeepLink />);

      closeDialog();

      const [url] = mockReplace.mock.calls[0]!;
      const [path, query] = (url as string).split("?");
      expect(path).toBe("/transactions");
      expect(new URLSearchParams(query).get("guide")).toBeNull();
      expect(Object.fromEntries(new URLSearchParams(query))).toEqual({
        month: "2026-03",
        type: "EXPENSE",
        status: "PLANNED",
      });
    });

    it("drops the question mark entirely when guide was the only param", () => {
      searchString = "guide=transactions";
      render(<GuideDeepLink />);

      closeDialog();

      expect(mockReplace).toHaveBeenCalledWith("/transactions", { scroll: false });
    });
  });
});
