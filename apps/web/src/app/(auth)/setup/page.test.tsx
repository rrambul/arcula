import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { setupAdmin } from "@/lib/auth/auth-api";
import SetupPage from "./page";
import { apiError } from "../auth-test-helpers";

type User = ReturnType<typeof userEvent.setup>;

const { push, refresh } = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));
vi.mock("@/lib/auth/auth-api", () => ({ setupAdmin: vi.fn() }));
const mockSetupAdmin = vi.mocked(setupAdmin);

async function fill(user: User, code = "ABCD-EFGH-JKMN") {
  // user.type rejects an empty string, and an empty field needs no typing.
  if (code) await user.type(screen.getByLabelText("Setup code"), code);
  await user.type(screen.getByLabelText("Your name"), "Admin");
  await user.type(screen.getByLabelText("Email"), "admin@b.co");
  await user.type(screen.getByLabelText("Password"), "12345678");
  await user.type(screen.getByLabelText("Confirm password"), "12345678");
  await user.click(screen.getByRole("button", { name: "Create admin account" }));
}

describe("SetupPage", () => {
  beforeEach(() => vi.clearAllMocks());

  it("explains that the first account becomes the admin", () => {
    render(<SetupPage />);

    expect(screen.getByRole("heading", { name: "Set up Arcula" })).toBeInTheDocument();
    expect(screen.getByText(/It becomes the admin of this install/)).toBeInTheDocument();
    // Nobody can sign in before the first account exists.
    expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
  });

  it("creates the admin and goes to the dashboard, staying busy meanwhile", async () => {
    const user = userEvent.setup();
    mockSetupAdmin.mockResolvedValue({} as never);
    render(<SetupPage />);

    await fill(user);

    await waitFor(() => expect(push).toHaveBeenCalledWith("/"));
    expect(refresh).toHaveBeenCalled();
    expect(mockSetupAdmin).toHaveBeenCalledWith({
      setupCode: "ABCD-EFGH-JKMN",
      displayName: "Admin",
      email: "admin@b.co",
      password: "12345678",
    });
    expect(screen.getByRole("button", { name: "Setting up..." })).toBeDisabled();
  });

  it("needs the setup code before it calls the API", async () => {
    const user = userEvent.setup();
    render(<SetupPage />);

    await fill(user, "");

    expect(await screen.findByText("Enter the setup code.")).toBeInTheDocument();
    expect(mockSetupAdmin).not.toHaveBeenCalled();
  });

  it("says when the setup code is wrong", async () => {
    const user = userEvent.setup();
    mockSetupAdmin.mockRejectedValue(apiError(403));
    render(<SetupPage />);

    await fill(user, "ABCD-EFGH-JKMX");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That setup code is not right. Copy it again from the server's log.",
    );
    expect(push).not.toHaveBeenCalled();
  });

  it("says when another visitor set the install up first", async () => {
    const user = userEvent.setup();
    mockSetupAdmin.mockRejectedValue(apiError(409));
    render(<SetupPage />);

    await fill(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This install is already set up. Sign in instead.",
    );
    expect(screen.getByRole("alert")).toHaveAttribute("id", "setup-error");
    expect(push).not.toHaveBeenCalled();
  });
});
