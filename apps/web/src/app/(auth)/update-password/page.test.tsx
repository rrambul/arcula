import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { confirmPasswordReset } from "@/lib/auth/auth-api";
import UpdatePasswordPage from "./page";
import { apiError } from "../auth-test-helpers";

const { search } = vi.hoisted(() => ({ search: { value: "" } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(search.value),
}));
vi.mock("@/lib/auth/auth-api", () => ({ confirmPasswordReset: vi.fn() }));
const mockConfirm = vi.mocked(confirmPasswordReset);

function fill(password: string, confirm: string) {
  fireEvent.change(screen.getByLabelText("New password"), { target: { value: password } });
  fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: confirm } });
  fireEvent.submit(screen.getByRole("button", { name: "Update password" }).closest("form")!);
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
    render(<UpdatePasswordPage />);

    fill("12345678", "12345679");

    expect(await screen.findByText("Passwords do not match")).toHaveAttribute(
      "id",
      "confirmPassword-error",
    );
    expect(mockConfirm).not.toHaveBeenCalled();
  });

  it("saves the password with the link's token, then asks to sign in again", async () => {
    mockConfirm.mockResolvedValue(undefined);
    render(<UpdatePasswordPage />);

    fill("12345678", "12345678");

    const heading = await screen.findByRole("heading", { name: "Password updated" });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(mockConfirm).toHaveBeenCalledWith("reset-tok", "12345678");
    expect(screen.getByText(/Your other devices were signed out/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    expect(screen.queryByLabelText("New password")).not.toBeInTheDocument();
  });

  it("translates the server's error and keeps the form", async () => {
    mockConfirm.mockRejectedValue(apiError(429, "Too Many Requests"));
    render(<UpdatePasswordPage />);

    fill("12345678", "12345678");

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
    mockConfirm.mockRejectedValue(apiError(400, "Invalid or expired reset token"));
    render(<UpdatePasswordPage />);

    fill("12345678", "12345678");

    await expectLinkGone();
    expect(screen.queryByText("Invalid or expired reset token")).not.toBeInTheDocument();
  });
});
