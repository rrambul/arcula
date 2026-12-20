import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { router } from "expo-router";
import { renderWithProviders } from "../test-utils";
import { HelpButton } from "@/components/help-button";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("HelpButton", () => {
  it("renders the help trigger", () => {
    renderWithProviders(<HelpButton guideId="transactions" />);
    expect(screen.getByLabelText(/Help/)).toBeTruthy();
  });

  it("opens the guide modal showing the title and a key action when pressed", () => {
    renderWithProviders(<HelpButton guideId="transactions" />);
    // Modal content is not rendered until the trigger is pressed.
    expect(screen.queryByText("How to")).toBeNull();

    fireEvent.click(screen.getByLabelText(/Help/));

    expect(screen.getByText("Transactions")).toBeTruthy();
    expect(screen.getByText("Tap the + button to add income or an expense.")).toBeTruthy();
  });

  it("deep-links into the assistant when 'Ask the assistant' is pressed", () => {
    renderWithProviders(<HelpButton guideId="transactions" />);
    fireEvent.click(screen.getByLabelText(/Help/));
    fireEvent.click(screen.getByText("Ask the assistant"));

    expect(vi.mocked(router.push)).toHaveBeenCalledTimes(1);
    const url = vi.mocked(router.push).mock.calls[0]?.[0] as string;
    expect(url.startsWith("/chat?ask=")).toBe(true);
  });

  it("renders null for an unknown guideId", () => {
    const { container } = renderWithProviders(<HelpButton guideId="does-not-exist" />);
    expect(screen.queryByLabelText(/Help/)).toBeNull();
    expect(container.querySelector('[aria-label^="Help"]')).toBeNull();
  });
});
