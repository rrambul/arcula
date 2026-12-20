import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import UpdatePasswordPage from "./page";
import { mockSupabaseAuth } from "../auth-test-helpers";

const { push, refresh } = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));

const withSession = () =>
  vi.fn().mockResolvedValue({ data: { session: { access_token: "t" } }, error: null });
const withoutSession = () => vi.fn().mockResolvedValue({ data: { session: null }, error: null });

async function fill(password: string, confirm: string) {
  // The submit button waits for the reset session check.
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Update password" })).toBeEnabled(),
  );
  fireEvent.change(screen.getByLabelText("New password"), { target: { value: password } });
  fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: confirm } });
  fireEvent.submit(screen.getByRole("button", { name: "Update password" }).closest("form")!);
}

describe("UpdatePasswordPage", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects a mismatch without calling Supabase", async () => {
    const updateUser = vi.fn();
    mockSupabaseAuth({ updateUser, getSession: withSession() });
    render(<UpdatePasswordPage />);

    await fill("12345678", "12345679");

    expect(await screen.findByText("Passwords do not match")).toHaveAttribute(
      "id",
      "confirmPassword-error",
    );
    expect(updateUser).not.toHaveBeenCalled();
  });

  it("updates the password and goes to the dashboard", async () => {
    const updateUser = vi.fn().mockResolvedValue({ error: null });
    mockSupabaseAuth({ updateUser, getSession: withSession() });
    render(<UpdatePasswordPage />);

    await fill("12345678", "12345678");

    await waitFor(() => expect(push).toHaveBeenCalledWith("/"));
    expect(updateUser).toHaveBeenCalledWith({ password: "12345678" });
  });

  it("translates the server's error", async () => {
    mockSupabaseAuth({
      getSession: withSession(),
      updateUser: vi.fn().mockResolvedValue({
        error: { code: "same_password", message: "Same password" },
      }),
    });
    render(<UpdatePasswordPage />);

    await fill("12345678", "12345678");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your new password must be different from the current one.",
    );
  });

  it("without a reset session, offers a new link instead of the form", async () => {
    mockSupabaseAuth({ getSession: withoutSession(), updateUser: vi.fn() });
    render(<UpdatePasswordPage />);

    expect(
      await screen.findByRole("heading", { name: "This link no longer works" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Request a new link" })).toHaveAttribute(
      "href",
      "/forgot-password",
    );
    expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", "/login");
    expect(screen.queryByLabelText("New password")).not.toBeInTheDocument();
  });

  it("shows the same state when the session runs out while the form is open", async () => {
    mockSupabaseAuth({
      getSession: withSession(),
      updateUser: vi.fn().mockResolvedValue({
        error: { name: "AuthSessionMissingError", message: "Auth session missing!" },
      }),
    });
    render(<UpdatePasswordPage />);

    await fill("12345678", "12345678");

    expect(
      await screen.findByRole("heading", { name: "This link no longer works" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Auth session missing!")).not.toBeInTheDocument();
  });
});
