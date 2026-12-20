import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ForgotPasswordPage from "./page";
import { mockSupabaseAuth } from "../auth-test-helpers";

const { search } = vi.hoisted(() => ({ search: { value: "" } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(search.value),
}));

function send(email: string) {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.submit(screen.getByRole("button", { name: "Send reset link" }).closest("form")!);
}

describe("ForgotPasswordPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    search.value = "";
  });

  it("sends the reset link and says so in the heading, with the address", async () => {
    const resetPasswordForEmail = vi.fn().mockResolvedValue({ error: null });
    mockSupabaseAuth({ resetPasswordForEmail });
    render(<ForgotPasswordPage />);

    send("a@b.co");

    const heading = await screen.findByRole("heading", { name: "Check your email" });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(screen.getByText(/a@b\.co/)).toBeInTheDocument();
    expect(screen.getByText(/Check your spam folder/)).toBeInTheDocument();
    expect(resetPasswordForEmail).toHaveBeenCalledWith("a@b.co", {
      redirectTo: `${window.location.origin}/auth/callback?next=/update-password`,
    });
  });

  it("resends the link, or goes back to the form for another address", async () => {
    const resetPasswordForEmail = vi.fn().mockResolvedValue({ error: null });
    mockSupabaseAuth({ resetPasswordForEmail });
    render(<ForgotPasswordPage />);
    send("a@b.co");

    fireEvent.click(await screen.findByRole("button", { name: "Resend email" }));
    expect(await screen.findByText("Sent again. Check your inbox.")).toBeInTheDocument();
    expect(resetPasswordForEmail).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole("button", { name: "Use another email" }));
    expect(screen.getByLabelText("Email")).toHaveValue("");
  });

  it("translates the server's error and keeps the form", async () => {
    mockSupabaseAuth({
      resetPasswordForEmail: vi.fn().mockResolvedValue({
        error: { code: "over_email_send_rate_limit", message: "Rate limited" },
      }),
    });
    render(<ForgotPasswordPage />);

    send("a@b.co");

    expect(await screen.findByRole("alert")).toHaveTextContent("Too many attempts in a row.");
    expect(screen.queryByText("Check your email")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send reset link" })).toBeEnabled();
  });

  it("explains an expired link from the e-mail", () => {
    search.value = "error=invalid_link";
    mockSupabaseAuth({ resetPasswordForEmail: vi.fn() });
    render(<ForgotPasswordPage />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "This link has expired or was already used. Request a new one below.",
    );
  });

  it("starts with the e-mail typed on the login page", () => {
    search.value = "email=a%40b.co";
    mockSupabaseAuth({ resetPasswordForEmail: vi.fn() });
    render(<ForgotPasswordPage />);

    expect(screen.getByLabelText("Email")).toHaveValue("a@b.co");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
