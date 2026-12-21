import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { makeManagedUser } from "@/test-utils";
import { ResetLinkDialog } from "./reset-link-dialog";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const stub = vi.hoisted(() => ({
  mutate: vi.fn(),
  reset: vi.fn(),
  isPending: false,
  data: undefined as undefined | { url: string; expiresAt: string },
}));
vi.mock("../api/use-admin", () => ({ useCreateResetLink: () => stub }));

const bia = makeManagedUser({ id: "user-2", displayName: "Bia" });
const link = {
  url: "https://money.home/reset-password?token=abc",
  expiresAt: "2026-12-21T12:00:00.000Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(stub, { isPending: false, data: undefined });
});

describe("ResetLinkDialog", () => {
  it("explains the link and makes one only when asked", async () => {
    const user = userEvent.setup();
    render(<ResetLinkDialog target={bia} onClose={vi.fn()} />);
    expect(screen.getByText(/lets Bia choose a new password/)).toBeInTheDocument();
    expect(stub.mutate).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Make link" }));
    expect(stub.mutate).toHaveBeenCalledWith("user-2");
  });

  it("shows the button busy while the link is made", () => {
    stub.isPending = true;
    render(<ResetLinkDialog target={bia} onClose={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Making…" })).toBeDisabled();
  });

  it("shows the link read-only with its expiry and a note to send it privately", async () => {
    const user = userEvent.setup();
    stub.data = link;
    const onClose = vi.fn();
    render(<ResetLinkDialog target={bia} onClose={onClose} />);
    const field = screen.getByLabelText("Link");
    expect(field).toHaveValue(link.url);
    expect(field).toHaveAttribute("readonly");
    expect(screen.getByText(/^Expires Dec 21, 2026/)).toBeInTheDocument();
    expect(screen.getByText(/Send this link to Bia privately/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("forgets the last link when it closes, so the next user never sees it", () => {
    const { rerender } = render(<ResetLinkDialog target={bia} onClose={vi.fn()} />);
    expect(stub.reset).not.toHaveBeenCalled();
    rerender(<ResetLinkDialog target={null} onClose={vi.fn()} />);
    expect(stub.reset).toHaveBeenCalled();
  });

  it("closes from Cancel", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<ResetLinkDialog target={bia} onClose={onClose} />);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
  });
});
