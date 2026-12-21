import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { requestPasswordReset } from "@/lib/auth/auth-api";
import { useAuthStatus } from "@/lib/auth/use-auth-status";
import { useQueryLoadingStub, useQueryStub } from "@/test-utils";
import ForgotPasswordPage from "./page";
import { apiError, makeAuthStatus } from "../auth-test-helpers";

type User = ReturnType<typeof userEvent.setup>;

const { search } = vi.hoisted(() => ({ search: { value: "" } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(search.value),
}));
vi.mock("@/lib/auth/auth-api", () => ({ requestPasswordReset: vi.fn() }));
vi.mock("@/lib/auth/use-auth-status", () => ({ useAuthStatus: vi.fn() }));
const mockRequestReset = vi.mocked(requestPasswordReset);
const mockUseAuthStatus = vi.mocked(useAuthStatus);

async function send(user: User, email: string) {
  await user.type(screen.getByLabelText("Email"), email);
  await user.click(screen.getByRole("button", { name: "Send reset link" }));
}

describe("ForgotPasswordPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    search.value = "";
    mockUseAuthStatus.mockReturnValue(useQueryStub(makeAuthStatus()) as never);
  });

  it("sends the reset link in the UI's language and says so in the heading, with the address", async () => {
    const user = userEvent.setup();
    mockRequestReset.mockResolvedValue(undefined);
    render(<ForgotPasswordPage />);

    await send(user, "a@b.co");

    const heading = await screen.findByRole("heading", { name: "Check your email" });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(screen.getByText(/a@b\.co/)).toBeInTheDocument();
    expect(screen.getByText(/Check your spam folder/)).toBeInTheDocument();
    expect(mockRequestReset).toHaveBeenCalledWith("a@b.co", "en");
  });

  it("resends the link, or goes back to the form for another address", async () => {
    const user = userEvent.setup();
    mockRequestReset.mockResolvedValue(undefined);
    render(<ForgotPasswordPage />);
    await send(user, "a@b.co");

    await user.click(await screen.findByRole("button", { name: "Resend email" }));
    expect(await screen.findByText("Sent again. Check your inbox.")).toBeInTheDocument();
    expect(mockRequestReset).toHaveBeenCalledTimes(2);
    expect(mockRequestReset).toHaveBeenLastCalledWith("a@b.co", "en");

    await user.click(screen.getByRole("button", { name: "Use another email" }));
    expect(screen.getByLabelText("Email")).toHaveValue("");
  });

  it("translates the server's error and keeps the form", async () => {
    const user = userEvent.setup();
    mockRequestReset.mockRejectedValue(apiError(429, "Too Many Requests"));
    render(<ForgotPasswordPage />);

    await send(user, "a@b.co");

    expect(await screen.findByRole("alert")).toHaveTextContent("Too many attempts in a row.");
    expect(screen.queryByText("Too Many Requests")).not.toBeInTheDocument();
    expect(screen.queryByText("Check your email")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send reset link" })).toBeEnabled();
  });

  it("checks the e-mail before sending", async () => {
    const user = userEvent.setup();
    render(<ForgotPasswordPage />);

    await send(user, "nope");

    expect(await screen.findByText("Enter a valid email, like you@example.com.")).toHaveAttribute(
      "id",
      "email-error",
    );
    expect(mockRequestReset).not.toHaveBeenCalled();
  });

  it("starts with the e-mail typed on the login page", () => {
    search.value = "email=a%40b.co";
    render(<ForgotPasswordPage />);

    expect(screen.getByLabelText("Email")).toHaveValue("a@b.co");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("without email on the server, sends the user to the admin instead of showing the form", () => {
    mockUseAuthStatus.mockReturnValue(
      useQueryStub(makeAuthStatus({ emailEnabled: false })) as never,
    );
    render(<ForgotPasswordPage />);

    expect(
      screen.getByRole("heading", { name: "Ask your admin for a reset link" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/This install cannot send email/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", "/login");
    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
  });

  it("shows the form while the install's status loads", () => {
    mockUseAuthStatus.mockReturnValue(useQueryLoadingStub() as never);
    render(<ForgotPasswordPage />);

    expect(screen.getByLabelText("Email")).toBeInTheDocument();
  });
});
