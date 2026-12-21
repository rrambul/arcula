import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { confirmPasswordReset } from "@/lib/auth/auth-api";
import UpdatePasswordPage from "./page";
import { apiError } from "../auth-test-helpers";

type User = ReturnType<typeof userEvent.setup>;

const { search } = vi.hoisted(() => ({ search: { value: "" } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(search.value),
}));
vi.mock("@/lib/auth/auth-api", () => ({ confirmPasswordReset: vi.fn() }));
const mockConfirm = vi.mocked(confirmPasswordReset);

async function fill(user: User, password: string, confirm: string) {
  await user.type(screen.getByLabelText("New password"), password);
  await user.type(screen.getByLabelText("Confirm password"), confirm);
  await user.click(screen.getByRole("button", { name: "Update password" }));
}

async function expectLinkGone() {
  expect(
    await screen.findByRole("heading", { name: "This link no longer works" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Request a new link" })).toHaveAttribute(
    "href",
    "/forgot-password",
  );
  expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", "/login");
  expect(screen.queryByLabelText("New password")).not.toBeInTheDocument();
}

describe("UpdatePasswordPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    search.value = "token=reset-tok";
  });

  it("rejects a mismatch without calling the API", async () => {
    const user = userEvent.setup();
    render(<UpdatePasswordPage />);

    await fill(user, "12345678", "12345679");

    expect(await screen.findByText("Passwords do not match")).toHaveAttribute(
      "id",
      "confirmPassword-error",
    );
    expect(mockConfirm).not.toHaveBeenCalled();
  });

  it("saves the password with the link's token, then asks to sign in again", async () => {
    const user = userEvent.setup();
    mockConfirm.mockResolvedValue(undefined);
    render(<UpdatePasswordPage />);

    await fill(user, "12345678", "12345678");

    const heading = await screen.findByRole("heading", { name: "Password updated" });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(mockConfirm).toHaveBeenCalledWith("reset-tok", "12345678");
    expect(screen.getByText(/Your other devices were signed out/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    expect(screen.queryByLabelText("New password")).not.toBeInTheDocument();
  });

  it("translates the server's error and keeps the form", async () => {
    const user = userEvent.setup();
    mockConfirm.mockRejectedValue(apiError(429, "Too Many Requests"));
    render(<UpdatePasswordPage />);

    await fill(user, "12345678", "12345678");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Too many attempts in a row.");
    expect(alert).toHaveAttribute("id", "update-error");
    expect(screen.queryByText("Too Many Requests")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Update password" })).toBeEnabled();
  });

  it("without a token, offers a new link instead of the form", async () => {
    search.value = "";
    render(<UpdatePasswordPage />);

    await expectLinkGone();
  });

  it("shows the same state when the server refuses the token as used or expired", async () => {
    const user = userEvent.setup();
    mockConfirm.mockRejectedValue(apiError(400, "Invalid or expired reset token"));
    render(<UpdatePasswordPage />);

    await fill(user, "12345678", "12345678");

    await expectLinkGone();
    expect(screen.queryByText("Invalid or expired reset token")).not.toBeInTheDocument();
  });
});
