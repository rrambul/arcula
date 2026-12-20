import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import LoginPage from "./page";
import { mockSupabaseAuth } from "../auth-test-helpers";

const { push, refresh, search } = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  search: { value: "" },
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh }),
  useSearchParams: () => new URLSearchParams(search.value),
}));

function fill(email: string, password: string) {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("LoginPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    search.value = "";
  });

  it("explains a failed confirmation link, not an expired reset link", () => {
    search.value = "error=confirmation_failed";
    mockSupabaseAuth({ signInWithPassword: vi.fn() });
    render(<LoginPage />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "This confirmation link has expired or was already used.",
    );
    expect(screen.queryByText(/reset link/i)).not.toBeInTheDocument();
  });

  it("shows no link notice on a plain visit", () => {
    mockSupabaseAuth({ signInWithPassword: vi.fn() });
    render(<LoginPage />);

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("signs in and goes to the dashboard, staying busy meanwhile", async () => {
    const signInWithPassword = vi.fn().mockResolvedValue({ error: null });
    mockSupabaseAuth({ signInWithPassword });
    render(<LoginPage />);

    fill("a@b.co", "secret123");

    await waitFor(() => expect(push).toHaveBeenCalledWith("/"));
    expect(signInWithPassword).toHaveBeenCalledWith({ email: "a@b.co", password: "secret123" });
    expect(screen.getByRole("button", { name: /signing in/i })).toBeDisabled();
  });

  it("translates a wrong password, marks both fields and lets the user try again", async () => {
    const signInWithPassword = vi.fn().mockResolvedValue({
      error: { code: "invalid_credentials", message: "Invalid login credentials" },
    });
    mockSupabaseAuth({ signInWithPassword });
    render(<LoginPage />);

    fill("a@b.co", "wrong");

    expect(await screen.findByRole("alert")).toHaveTextContent("Incorrect email or password.");
    expect(screen.queryByText("Invalid login credentials")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Password")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
    expect(push).not.toHaveBeenCalled();
  });

  it("checks the fields itself and ties each message to its field", async () => {
    const signInWithPassword = vi.fn();
    mockSupabaseAuth({ signInWithPassword });
    render(<LoginPage />);

    fill("not-an-email", "");

    expect(await screen.findByText("Enter a valid email, like you@example.com.")).toHaveAttribute(
      "id",
      "email-error",
    );
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-describedby", "email-error");
    expect(screen.getByLabelText("Password")).toHaveAttribute("aria-describedby", "password-error");
    expect(screen.getByText("Enter your password.")).toBeInTheDocument();
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it("offers to resend the confirmation when the e-mail is not confirmed", async () => {
    const resend = vi.fn().mockResolvedValue({ error: null });
    mockSupabaseAuth({
      signInWithPassword: vi.fn().mockResolvedValue({
        error: { code: "email_not_confirmed", message: "Email not confirmed" },
      }),
      resend,
    });
    render(<LoginPage />);

    fill("a@b.co", "secret123");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Confirm your email before signing in.",
    );
    expect(screen.getByLabelText("Email")).not.toHaveAttribute("aria-invalid");
    fireEvent.click(screen.getByRole("button", { name: "Resend email" }));

    expect(await screen.findByText("Sent again. Check your inbox.")).toBeInTheDocument();
    expect(resend).toHaveBeenCalledWith({
      type: "signup",
      email: "a@b.co",
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
  });

  it("carries the typed e-mail to the reset page", () => {
    mockSupabaseAuth({ signInWithPassword: vi.fn() });
    render(<LoginPage />);

    expect(screen.getByRole("link", { name: "Forgot password?" })).toHaveAttribute(
      "href",
      "/forgot-password",
    );
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a+b@c.co" } });

    expect(screen.getByRole("link", { name: "Forgot password?" })).toHaveAttribute(
      "href",
      "/forgot-password?email=a%2Bb%40c.co",
    );
  });

  it("shows the typed password on request", () => {
    mockSupabaseAuth({ signInWithPassword: vi.fn() });
    render(<LoginPage />);

    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "text");
  });
});
