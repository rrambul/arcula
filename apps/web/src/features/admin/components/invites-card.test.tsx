import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { UserRole } from "@arcula/shared-types";
import { makeInvite, useQueryErrorStub, useQueryLoadingStub, useQueryStub } from "@/test-utils";
import { InvitesCard } from "./invites-card";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
import { toast } from "sonner";

const stubs = vi.hoisted(() => ({
  create: {
    mutateAsync: vi.fn(),
    reset: vi.fn(),
    isPending: false,
    data: undefined as undefined | { url: string },
  },
  remove: { mutate: vi.fn(), isPending: false },
}));

vi.mock("../api/use-admin", () => ({
  useInvites: vi.fn(),
  useCreateInvite: () => stubs.create,
  useDeleteInvite: () => stubs.remove,
}));
import { useInvites } from "../api/use-admin";

const open = makeInvite({ id: "inv-open", email: null, expiresAt: "2026-12-27T12:00:00.000Z" });
const locked = makeInvite({ id: "inv-bia", email: "bia@home.test", role: UserRole.ADMIN });

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(stubs.create, { isPending: false, data: undefined });
  vi.mocked(useInvites).mockReturnValue(useQueryStub([open, locked]) as any);
});

describe("InvitesCard", () => {
  it("shows a skeleton while loading, a retry on error and a line when there are none", () => {
    vi.mocked(useInvites).mockReturnValue(useQueryLoadingStub() as any);
    const { rerender } = render(<InvitesCard />);
    expect(screen.queryByRole("list")).not.toBeInTheDocument();

    const error = useQueryErrorStub();
    vi.mocked(useInvites).mockReturnValue(error as any);
    rerender(<InvitesCard />);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(error.refetch).toHaveBeenCalled();

    vi.mocked(useInvites).mockReturnValue(useQueryStub([]) as any);
    rerender(<InvitesCard />);
    expect(screen.getByText("No pending invites.")).toBeInTheDocument();
  });

  it("lists who can use each invite, its role and when it expires", () => {
    render(<InvitesCard />);
    const [first, second] = screen.getAllByRole("listitem");
    expect(within(first!).getByText("Anyone with the link")).toBeInTheDocument();
    expect(within(first!).getByText("Member")).toBeInTheDocument();
    expect(within(first!).getByText(/^Expires Dec 27, 2026/)).toBeInTheDocument();
    expect(within(second!).getByText("bia@home.test")).toBeInTheDocument();
    expect(within(second!).getByText("Admin")).toBeInTheDocument();
  });

  it("confirms, then deletes an invite", () => {
    stubs.remove.mutate.mockImplementation((_v, opts: { onSuccess: () => void }) =>
      opts.onSuccess(),
    );
    render(<InvitesCard />);
    fireEvent.click(screen.getByRole("button", { name: "Delete invite: bia@home.test" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Delete this invite?")).toBeInTheDocument();
    expect(within(dialog).getByText(/Its link stops working/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(stubs.remove.mutate).toHaveBeenCalledWith("inv-bia", expect.anything());
    expect(toast.success).toHaveBeenCalledWith("Invite deleted");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    stubs.remove.mutate.mockReset();
  });

  it("makes an open member invite from the empty form", async () => {
    stubs.create.mutateAsync.mockResolvedValue({});
    render(<InvitesCard />);
    fireEvent.click(screen.getByRole("button", { name: "Invite someone" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Make invite link" }));
    await waitFor(() => expect(stubs.create.mutateAsync).toHaveBeenCalledWith({ role: "MEMBER" }));
  });

  it("locks the invite to an email and gives the chosen role", async () => {
    stubs.create.mutateAsync.mockResolvedValue({});
    render(<InvitesCard />);
    fireEvent.click(screen.getByRole("button", { name: "Invite someone" }));
    fireEvent.change(screen.getByLabelText("Email (optional)"), {
      target: { value: " Bia@Home.test " },
    });
    fireEvent.change(screen.getByLabelText("Role"), { target: { value: "ADMIN" } });
    fireEvent.click(screen.getByRole("button", { name: "Make invite link" }));
    await waitFor(() =>
      expect(stubs.create.mutateAsync).toHaveBeenCalledWith({
        email: "bia@home.test",
        role: "ADMIN",
      }),
    );
  });

  it("refuses a broken email without calling the API", async () => {
    render(<InvitesCard />);
    fireEvent.click(screen.getByRole("button", { name: "Invite someone" }));
    fireEvent.change(screen.getByLabelText("Email (optional)"), { target: { value: "bia@" } });
    fireEvent.click(screen.getByRole("button", { name: "Make invite link" }));
    expect(await screen.findByText("Enter a valid email address")).toBeInTheDocument();
    expect(screen.getByLabelText("Email (optional)")).toHaveAttribute("aria-invalid", "true");
    expect(stubs.create.mutateAsync).not.toHaveBeenCalled();
  });

  it("keeps the dialog open when the request fails", async () => {
    stubs.create.mutateAsync.mockRejectedValue(new Error("nope"));
    render(<InvitesCard />);
    fireEvent.click(screen.getByRole("button", { name: "Invite someone" }));
    fireEvent.click(screen.getByRole("button", { name: "Make invite link" }));
    await waitFor(() => expect(stubs.create.mutateAsync).toHaveBeenCalled());
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("shows the new link once with a copy button, and forgets it on close", () => {
    stubs.create.data = { url: "https://money.home/signup?invite=xyz" };
    render(<InvitesCard />);
    fireEvent.click(screen.getByRole("button", { name: "Invite someone" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByLabelText("Link")).toHaveValue(
      "https://money.home/signup?invite=xyz",
    );
    expect(within(dialog).getByRole("button", { name: "Copy" })).toBeInTheDocument();
    expect(within(dialog).getByText(/shown only once. It works for 7 days/)).toBeInTheDocument();
    stubs.create.reset.mockClear();
    fireEvent.click(within(dialog).getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(stubs.create.reset).toHaveBeenCalled();
  });

  it("shows the button busy while the invite is made", () => {
    stubs.create.isPending = true;
    render(<InvitesCard />);
    fireEvent.click(screen.getByRole("button", { name: "Invite someone" }));
    expect(screen.getByRole("button", { name: "Making…" })).toBeDisabled();
  });
});
