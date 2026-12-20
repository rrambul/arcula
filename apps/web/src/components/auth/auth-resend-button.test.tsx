import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ApiError } from "@/lib/api-error";
import { AuthResendButton } from "./auth-resend-button";

describe("AuthResendButton", () => {
  it("says the e-mail went out again", async () => {
    const onResend = vi.fn().mockResolvedValue(undefined);
    render(<AuthResendButton onResend={onResend} />);

    fireEvent.click(screen.getByRole("button", { name: "Resend email" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Sent again. Check your inbox.");
    expect(onResend).toHaveBeenCalledTimes(1);
  });

  it("is busy while the request is out", async () => {
    let finish: () => void = () => {};
    const onResend = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    render(<AuthResendButton onResend={onResend} />);

    fireEvent.click(screen.getByRole("button", { name: "Resend email" }));

    expect(await screen.findByRole("button", { name: "Resending..." })).toBeDisabled();
    finish();
    expect(await screen.findByRole("button", { name: "Resend email" })).toBeEnabled();
  });

  it("translates a refusal", async () => {
    render(
      <AuthResendButton
        onResend={vi.fn().mockRejectedValue(new ApiError("Too Many Requests", 429, null))}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Resend email" }));

    expect(await screen.findByText(/Too many attempts in a row/)).toBeInTheDocument();
    expect(screen.queryByText("Too Many Requests")).not.toBeInTheDocument();
  });

  it("reports a network failure", async () => {
    render(<AuthResendButton onResend={vi.fn().mockRejectedValue(new TypeError("offline"))} />);

    fireEvent.click(screen.getByRole("button", { name: "Resend email" }));

    expect(await screen.findByText(/Can't reach the server/)).toBeInTheDocument();
  });
});
