import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import SignupPage from "./page";
import { mockSupabaseAuth } from "../auth-test-helpers";

const { push, refresh } = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

function fill(password: string, confirm: string, email = "a@b.co") {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
  fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: confirm } });
  fireEvent.submit(screen.getByRole("button", { name: "Create account" }).closest("form")!);
}

const withSession = { data: { session: { access_token: "t" } }, error: null };

describe("SignupPage", () => {
  beforeEach(() => vi.clearAllMocks());

  it("does not call Supabase when the passwords differ, and marks only the confirmation", async () => {
    const signUp = vi.fn();
    mockSupabaseAuth({ signUp });
    render(<SignupPage />);

    fill("12345678", "87654321");

    expect(await screen.findByText("Passwords do not match")).toHaveAttribute(
      "id",
      "confirmPassword-error",
    );
    expect(screen.getByLabelText("Confirm password")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Email")).not.toHaveAttribute("aria-invalid");
    expect(screen.getByLabelText("Password")).not.toHaveAttribute("aria-invalid");
    expect(signUp).not.toHaveBeenCalled();
  });

  it("reports a short password under the password field", async () => {
    mockSupabaseAuth({ signUp: vi.fn() });
    render(<SignupPage />);

    fill("123", "456");

    expect(await screen.findByText("Password must be at least 8 characters")).toHaveAttribute(
      "id",
      "password-error",
    );
  });

  it("checks the e-mail in the app's words", async () => {
    mockSupabaseAuth({ signUp: vi.fn() });
    render(<SignupPage />);

    fill("12345678", "12345678", "");

    expect(await screen.findByText("Enter your email.")).toBeInTheDocument();
  });

  it("signs up with the email callback and goes to the dashboard", async () => {
    const signUp = vi.fn().mockResolvedValue(withSession);
    mockSupabaseAuth({ signUp });
    render(<SignupPage />);

    fill("12345678", "12345678");

    await waitFor(() => expect(push).toHaveBeenCalledWith("/"));
    expect(signUp).toHaveBeenCalledWith({
      email: "a@b.co",
      password: "12345678",
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
  });

  it("asks to confirm the e-mail when Supabase opens no session yet", async () => {
    const resend = vi.fn().mockResolvedValue({ error: null });
    mockSupabaseAuth({
      signUp: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
      resend,
    });
    render(<SignupPage />);

    fill("12345678", "12345678");

    const heading = await screen.findByRole("heading", { name: "Confirm your email" });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(screen.getByText(/We sent a link to a@b\.co/)).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Resend email" }));
    await waitFor(() =>
      expect(resend).toHaveBeenCalledWith({
        type: "signup",
        email: "a@b.co",
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Use another email" }));
    expect(screen.getByLabelText("Email")).toHaveValue("");
  });

  it("translates the server's error", async () => {
    mockSupabaseAuth({
      signUp: vi.fn().mockResolvedValue({
        data: { session: null },
        error: { code: "user_already_exists", message: "User already registered" },
      }),
    });
    render(<SignupPage />);

    fill("12345678", "12345678");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "An account with this email already exists.",
    );
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
    expect(push).not.toHaveBeenCalled();
  });

  it("links the terms and the privacy policy", () => {
    mockSupabaseAuth({ signUp: vi.fn() });
    render(<SignupPage />);

    expect(screen.getByRole("link", { name: "Terms of use" })).toHaveAttribute("href", "/terms");
    expect(screen.getByRole("link", { name: "Privacy policy" })).toHaveAttribute(
      "href",
      "/privacy",
    );
  });
});
