import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { requestPasswordReset } from "@/lib/auth/auth-api";
import { useAuthStatus } from "@/lib/auth/use-auth-status";
import { useQueryLoadingStub, useQueryStub } from "@/test-utils";
import ForgotPasswordPage from "./page";
import { apiError, makeAuthStatus } from "../auth-test-helpers";

const { search } = vi.hoisted(() => ({ search: { value: "" } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(search.value),
}));
vi.mock("@/lib/auth/auth-api", () => ({ requestPasswordReset: vi.fn() }));
vi.mock("@/lib/auth/use-auth-status", () => ({ useAuthStatus: vi.fn() }));
const mockRequestReset = vi.mocked(requestPasswordReset);
const mockUseAuthStatus = vi.mocked(useAuthStatus);

function send(email: string) {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.submit(screen.getByRole("button", { name: "Send reset link" }).closest("form")!);
}

describe("ForgotPasswordPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    search.value = "";
    mockUseAuthStatus.mockReturnValue(useQueryStub(makeAuthStatus()) as never);
  });

  it("sends the reset link in the UI's language and says so in the heading, with the address", async () => {
    mockRequestReset.mockResolvedValue(undefined);
    render(<ForgotPasswordPage />);

    send("a@b.co");

    const heading = await screen.findByRole("heading", { name: "Check your email" });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(screen.getByText(/a@b\.co/)).toBeInTheDocument();
    expect(screen.getByText(/Check your spam folder/)).toBeInTheDocument();
    expect(mockRequestReset).toHaveBeenCalledWith("a@b.co", "en");
  });

  it("resends the link, or goes back to the form for another address", async () => {
    mockRequestReset.mockResolvedValue(undefined);
    render(<ForgotPasswordPage />);
    send("a@b.co");

    fireEvent.click(await screen.findByRole("button", { name: "Resend email" }));
    expect(await screen.findByText("Sent again. Check your inbox.")).toBeInTheDocument();
    expect(mockRequestReset).toHaveBeenCalledTimes(2);
    expect(mockRequestReset).toHaveBeenLastCalledWith("a@b.co", "en");

    fireEvent.click(screen.getByRole("button", { name: "Use another email" }));
    expect(screen.getByLabelText("Email")).toHaveValue("");
  });

  it("translates the server's error and keeps the form", async () => {
    mockRequestReset.mockRejectedValue(apiError(429, "Too Many Requests"));
    render(<ForgotPasswordPage />);

    send("a@b.co");

    expect(await screen.findByRole("alert")).toHaveTextContent("Too many attempts in a row.");
    expect(screen.queryByText("Too Many Requests")).not.toBeInTheDocument();
    expect(screen.queryByText("Check your email")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send reset link" })).toBeEnabled();
  });

  it("checks the e-mail before sending", async () => {
    render(<ForgotPasswordPage />);

    send("nope");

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
