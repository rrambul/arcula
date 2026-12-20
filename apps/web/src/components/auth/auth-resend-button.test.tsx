import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { AuthResendButton } from "./auth-resend-button";

describe("AuthResendButton", () => {
  it("says the e-mail went out again", async () => {
    const onResend = vi.fn().mockResolvedValue({ error: null });
    render(<AuthResendButton onResend={onResend} />);

    fireEvent.click(screen.getByRole("button", { name: "Resend email" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Sent again. Check your inbox.");
    expect(onResend).toHaveBeenCalledTimes(1);
  });

  it("translates a refusal", async () => {
    render(
      <AuthResendButton
        onResend={vi.fn().mockResolvedValue({ error: { code: "over_email_send_rate_limit" } })}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Resend email" }));

    expect(await screen.findByText(/Too many attempts in a row/)).toBeInTheDocument();
  });

  it("reports a network failure", async () => {
    render(<AuthResendButton onResend={vi.fn().mockRejectedValue(new Error("offline"))} />);

    fireEvent.click(screen.getByRole("button", { name: "Resend email" }));

    expect(await screen.findByText(/Can't reach the server/)).toBeInTheDocument();
  });
});
