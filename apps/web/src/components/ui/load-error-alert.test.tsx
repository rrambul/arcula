import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { LoadErrorAlert } from "./load-error-alert";
import { ApiError } from "@/lib/api-error";

describe("LoadErrorAlert", () => {
  it("says what failed and retries", () => {
    const onRetry = vi.fn();
    render(<LoadErrorAlert message="Couldn't load your budgets." onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load your budgets.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("shows the request id of an API error, never its message", () => {
    render(
      <LoadErrorAlert
        message="Couldn't load your budgets."
        onRetry={vi.fn()}
        error={new ApiError("Internal server error", 500, "req-42")}
      />,
    );
    expect(screen.getByText("Request ID: req-42")).toBeInTheDocument();
    expect(screen.queryByText("Internal server error")).not.toBeInTheDocument();
  });
});
