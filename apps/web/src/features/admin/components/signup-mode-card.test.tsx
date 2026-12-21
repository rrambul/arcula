import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SignupMode } from "@arcula/shared-types";
import { useQueryErrorStub, useQueryLoadingStub, useQueryStub } from "@/test-utils";
import { SignupModeCard } from "./signup-mode-card";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
import { toast } from "sonner";

const stub = vi.hoisted(() => ({
  mutate: vi.fn(),
  isPending: false,
  variables: undefined as undefined | { signupMode: string },
}));
vi.mock("../api/use-admin", () => ({
  useInstanceSettings: vi.fn(),
  useUpdateInstanceSettings: () => stub,
}));
import { useInstanceSettings } from "../api/use-admin";

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(stub, { isPending: false, variables: undefined });
  vi.mocked(useInstanceSettings).mockReturnValue(
    useQueryStub({ signupMode: SignupMode.INVITE_ONLY }) as any,
  );
});

describe("SignupModeCard", () => {
  it("shows a skeleton while loading and a retry on error", async () => {
    const user = userEvent.setup();
    vi.mocked(useInstanceSettings).mockReturnValue(useQueryLoadingStub() as any);
    const { rerender } = render(<SignupModeCard />);
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();

    const error = useQueryErrorStub();
    vi.mocked(useInstanceSettings).mockReturnValue(error as any);
    rerender(<SignupModeCard />);
    expect(screen.getByText("Couldn't load the sign-up setting.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(error.refetch).toHaveBeenCalled();
  });

  it("checks invite only by default, with no warning", () => {
    render(<SignupModeCard />);
    expect(screen.getByRole("radio", { name: "Invite only" })).toBeChecked();
    expect(
      screen.getByRole("radio", { name: "Anyone with the link to this app can sign up" }),
    ).not.toBeChecked();
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
  });

  it("opens sign-up when asked and confirms it", async () => {
    const user = userEvent.setup();
    stub.mutate.mockImplementation((_v, opts: { onSuccess: () => void }) => opts.onSuccess());
    render(<SignupModeCard />);
    await user.click(
      screen.getByRole("radio", { name: "Anyone with the link to this app can sign up" }),
    );
    expect(stub.mutate).toHaveBeenCalledWith({ signupMode: "OPEN" }, expect.anything());
    expect(toast.success).toHaveBeenCalledWith("Sign-up setting saved");
    stub.mutate.mockReset();
  });

  it("warns while sign-up is open", () => {
    vi.mocked(useInstanceSettings).mockReturnValue(
      useQueryStub({ signupMode: SignupMode.OPEN }) as any,
    );
    render(<SignupModeCard />);
    expect(screen.getByRole("note")).toHaveTextContent(/strangers can make accounts/);
  });

  it("shows the choice being saved at once, with both options locked", () => {
    Object.assign(stub, { isPending: true, variables: { signupMode: SignupMode.OPEN } });
    render(<SignupModeCard />);
    const open = screen.getByRole("radio", {
      name: "Anyone with the link to this app can sign up",
    });
    expect(open).toBeChecked();
    expect(open).toBeDisabled();
    expect(screen.getByRole("note")).toBeInTheDocument();
  });
});
