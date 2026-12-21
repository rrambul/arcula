import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { signIn } from "@/lib/auth/auth-api";
import LoginPage from "./page";
import { apiError } from "../auth-test-helpers";

type User = ReturnType<typeof userEvent.setup>;

const { push, refresh } = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/auth/auth-api", () => ({ signIn: vi.fn() }));
const mockSignIn = vi.mocked(signIn);

async function fill(user: User, email: string, password: string) {
  // user.type rejects an empty string, and an empty field needs no typing.
  if (email) await user.type(screen.getByLabelText("Email"), email);
  if (password) await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("LoginPage", () => {
  beforeEach(() => vi.clearAllMocks());

  it("shows no error on a plain visit", () => {
    render(<LoginPage />);

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("signs in and goes to the dashboard, staying busy meanwhile", async () => {
    const user = userEvent.setup();
    mockSignIn.mockResolvedValue({} as never);
    render(<LoginPage />);

    await fill(user, "a@b.co", "secret123");

    await waitFor(() => expect(push).toHaveBeenCalledWith("/"));
    expect(refresh).toHaveBeenCalled();
    expect(mockSignIn).toHaveBeenCalledWith({ email: "a@b.co", password: "secret123" });
    expect(screen.getByRole("button", { name: /signing in/i })).toBeDisabled();
  });

  it("translates a wrong password, marks both fields and lets the user try again", async () => {
    const user = userEvent.setup();
    mockSignIn.mockRejectedValue(apiError(401, "Invalid email or password"));
    render(<LoginPage />);

    await fill(user, "a@b.co", "wrong");

    expect(await screen.findByRole("alert")).toHaveTextContent("Incorrect email or password.");
    expect(screen.queryByText("Invalid email or password")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Password")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
    expect(push).not.toHaveBeenCalled();
  });

  it("says a disabled account is disabled, without marking the fields", async () => {
    const user = userEvent.setup();
    mockSignIn.mockRejectedValue(apiError(403));
    render(<LoginPage />);

    await fill(user, "a@b.co", "secret123");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This account is disabled. Ask your admin.",
    );
    expect(screen.getByLabelText("Email")).not.toHaveAttribute("aria-invalid");
    expect(screen.getByLabelText("Password")).not.toHaveAttribute("aria-invalid");
  });

  it("reports a rate limit and a network failure in the app's words", async () => {
    const user = userEvent.setup();
    mockSignIn.mockRejectedValueOnce(apiError(429)).mockRejectedValueOnce(new TypeError("fetch"));
    render(<LoginPage />);

    await fill(user, "a@b.co", "secret123");
    expect(await screen.findByRole("alert")).toHaveTextContent("Too many attempts in a row.");

    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText(/Can't reach the server/)).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).not.toHaveAttribute("aria-invalid");
  });

  it("checks the fields itself and ties each message to its field", async () => {
    const user = userEvent.setup();
    render(<LoginPage />);

    await fill(user, "not-an-email", "");

    expect(await screen.findByText("Enter a valid email, like you@example.com.")).toHaveAttribute(
      "id",
      "email-error",
    );
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-describedby", "email-error");
    expect(screen.getByLabelText("Password")).toHaveAttribute("aria-describedby", "password-error");
    expect(screen.getByText("Enter your password.")).toBeInTheDocument();
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it("carries the typed e-mail to the reset page", async () => {
    const user = userEvent.setup();
    render(<LoginPage />);

    expect(screen.getByRole("link", { name: "Forgot password?" })).toHaveAttribute(
      "href",
      "/forgot-password",
    );
    await user.type(screen.getByLabelText("Email"), "a+b@c.co");

    expect(screen.getByRole("link", { name: "Forgot password?" })).toHaveAttribute(
      "href",
      "/forgot-password?email=a%2Bb%40c.co",
    );
  });

  it("links to sign-up", () => {
    render(<LoginPage />);

    expect(screen.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/signup");
  });

  it("shows the typed password on request", async () => {
    const user = userEvent.setup();
    render(<LoginPage />);

    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "text");
  });
});
