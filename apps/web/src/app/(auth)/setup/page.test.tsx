import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { setupAdmin } from "@/lib/auth/auth-api";
import SetupPage from "./page";
import { apiError } from "../auth-test-helpers";

const { push, refresh } = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));
vi.mock("@/lib/auth/auth-api", () => ({ setupAdmin: vi.fn() }));
const mockSetupAdmin = vi.mocked(setupAdmin);

function fill() {
  fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Admin" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "admin@b.co" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "12345678" } });
  fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "12345678" } });
  fireEvent.click(screen.getByRole("button", { name: "Create admin account" }));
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
    mockSetupAdmin.mockResolvedValue({} as never);
    render(<SetupPage />);

    fill();

    await waitFor(() => expect(push).toHaveBeenCalledWith("/"));
    expect(refresh).toHaveBeenCalled();
    expect(mockSetupAdmin).toHaveBeenCalledWith({
      displayName: "Admin",
      email: "admin@b.co",
      password: "12345678",
    });
    expect(screen.getByRole("button", { name: "Setting up..." })).toBeDisabled();
  });

  it("says when another visitor set the install up first", async () => {
    mockSetupAdmin.mockRejectedValue(apiError(409));
    render(<SetupPage />);

    fill();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This install is already set up. Sign in instead.",
    );
    expect(screen.getByRole("alert")).toHaveAttribute("id", "setup-error");
    expect(push).not.toHaveBeenCalled();
  });
});
