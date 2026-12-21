import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { signUp } from "@/lib/auth/auth-api";
import { useAuthStatus } from "@/lib/auth/use-auth-status";
import { useQueryLoadingStub, useQueryStub } from "@/test-utils";
import SignupPage from "./page";
import { apiError, makeAuthStatus } from "../auth-test-helpers";

type User = ReturnType<typeof userEvent.setup>;

const { push, refresh, search } = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  search: { value: "" },
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh }),
  useSearchParams: () => new URLSearchParams(search.value),
}));
vi.mock("@/lib/auth/auth-api", () => ({ signUp: vi.fn() }));
vi.mock("@/lib/auth/use-auth-status", () => ({ useAuthStatus: vi.fn() }));
const mockSignUp = vi.mocked(signUp);
const mockUseAuthStatus = vi.mocked(useAuthStatus);

async function fill(user: User, password: string, confirm: string, email = "a@b.co", name = "Sam") {
  await user.type(screen.getByLabelText("Your name"), name);
  // user.type rejects an empty string, and an empty field needs no typing.
  if (email) await user.type(screen.getByLabelText("Email"), email);
  await user.type(screen.getByLabelText("Password"), password);
  await user.type(screen.getByLabelText("Confirm password"), confirm);
  await user.click(screen.getByRole("button", { name: "Create account" }));
}

describe("SignupPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    search.value = "";
    mockUseAuthStatus.mockReturnValue(useQueryStub(makeAuthStatus()) as never);
  });

  it("does not call the API when the passwords differ, and marks only the confirmation", async () => {
    const user = userEvent.setup();
    render(<SignupPage />);

    await fill(user, "12345678", "87654321");

    expect(await screen.findByText("Passwords do not match")).toHaveAttribute(
      "id",
      "confirmPassword-error",
    );
    expect(screen.getByLabelText("Confirm password")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Email")).not.toHaveAttribute("aria-invalid");
    expect(screen.getByLabelText("Password")).not.toHaveAttribute("aria-invalid");
    expect(mockSignUp).not.toHaveBeenCalled();
  });

  it("reports a short password under the password field", async () => {
    const user = userEvent.setup();
    render(<SignupPage />);

    await fill(user, "123", "456");

    expect(await screen.findByText("Password must be at least 8 characters")).toHaveAttribute(
      "id",
      "password-error",
    );
  });

  it("checks the e-mail and the name in the app's words", async () => {
    const user = userEvent.setup();
    render(<SignupPage />);

    await fill(user, "12345678", "12345678", "", "  ");

    expect(await screen.findByText("Enter your email.")).toBeInTheDocument();
    expect(screen.getByText("Enter your name.")).toHaveAttribute("id", "displayName-error");
    expect(mockSignUp).not.toHaveBeenCalled();
  });

  it("signs up with the name and goes to the dashboard", async () => {
    const user = userEvent.setup();
    mockSignUp.mockResolvedValue({} as never);
    render(<SignupPage />);

    expect(screen.getByText("Start managing your personal finances")).toBeInTheDocument();
    await fill(user, "12345678", "12345678");

    await waitFor(() => expect(push).toHaveBeenCalledWith("/"));
    expect(refresh).toHaveBeenCalled();
    expect(mockSignUp).toHaveBeenCalledWith({
      displayName: "Sam",
      email: "a@b.co",
      password: "12345678",
      inviteToken: undefined,
    });
    // The setup code belongs to first-run setup only: sign-up never sends one.
    expect(mockSignUp.mock.calls[0]![0]).not.toHaveProperty("setupCode");
    expect(screen.queryByLabelText("Setup code")).not.toBeInTheDocument();
  });

  it("sends the invite token from the link and says the visitor was invited", async () => {
    const user = userEvent.setup();
    search.value = "invite=tok-123";
    mockUseAuthStatus.mockReturnValue(useQueryStub(makeAuthStatus({ signupOpen: false })) as never);
    mockSignUp.mockResolvedValue({} as never);
    render(<SignupPage />);

    expect(
      screen.getByText("You were invited to this install. Create your account to start."),
    ).toBeInTheDocument();
    await fill(user, "12345678", "12345678");

    await waitFor(() =>
      expect(mockSignUp).toHaveBeenCalledWith(expect.objectContaining({ inviteToken: "tok-123" })),
    );
  });

  it("without an invite on an invite-only install, explains instead of showing the form", () => {
    mockUseAuthStatus.mockReturnValue(useQueryStub(makeAuthStatus({ signupOpen: false })) as never);
    render(<SignupPage />);

    expect(screen.getByRole("heading", { name: "Sign-up needs an invite" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", "/login");
    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
  });

  it("shows the form while the install's status loads", () => {
    mockUseAuthStatus.mockReturnValue(useQueryLoadingStub() as never);
    render(<SignupPage />);

    expect(screen.getByLabelText("Email")).toBeInTheDocument();
  });

  it("translates an existing account and marks the email", async () => {
    const user = userEvent.setup();
    mockSignUp.mockRejectedValue(apiError(409, "Email already registered"));
    render(<SignupPage />);

    await fill(user, "12345678", "12345678");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "An account with this email already exists.",
    );
    expect(screen.queryByText("Email already registered")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: "Create account" })).toBeEnabled();
    expect(push).not.toHaveBeenCalled();
  });

  it.each([
    [apiError(403), "You need an invite link to sign up."],
    [apiError(400, "Invite expired"), "This invite link is not valid or has expired."],
  ])("translates invite refusals (%#)", async (error, text) => {
    const user = userEvent.setup();
    mockSignUp.mockRejectedValue(error);
    render(<SignupPage />);

    await fill(user, "12345678", "12345678");

    expect(await screen.findByRole("alert")).toHaveTextContent(text);
    expect(screen.getByLabelText("Email")).not.toHaveAttribute("aria-invalid");
  });

  it("marks the email when the invite is for another address", async () => {
    const user = userEvent.setup();
    search.value = "invite=tok";
    mockSignUp.mockRejectedValue(apiError(400, "This invite is for a different email"));
    render(<SignupPage />);

    await fill(user, "12345678", "12345678");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This invite is for a different email address.",
    );
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
  });
});
