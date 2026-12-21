import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { makeSession, useQueryErrorStub, useQueryLoadingStub, useQueryStub } from "@/test-utils";
import { SettingsDevicesSection } from "./settings-devices-section";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
import { toast } from "sonner";

const revoke = vi.hoisted(() => ({
  mutate: vi.fn(),
  isPending: false,
  variables: undefined as string | undefined,
}));
vi.mock("../api/use-sessions", () => ({
  useSessions: vi.fn(),
  useRevokeSession: () => revoke,
}));
import { useSessions } from "../api/use-sessions";

const here = makeSession({ id: "here", current: true, lastActiveAt: "2026-12-20T09:30:00.000Z" });
const phone = makeSession({
  id: "phone",
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  lastActiveAt: "2026-12-18T20:00:00.000Z",
});
const unknown = makeSession({
  id: "unknown",
  userAgent: null,
  lastActiveAt: "2026-11-01T08:00:00.000Z",
});

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(revoke, { isPending: false, variables: undefined });
  vi.mocked(useSessions).mockReturnValue(useQueryStub([unknown, phone, here]) as any);
});

describe("SettingsDevicesSection", () => {
  it("shows a skeleton while loading and a retry on error", async () => {
    const user = userEvent.setup();
    vi.mocked(useSessions).mockReturnValue(useQueryLoadingStub() as any);
    const { rerender } = render(<SettingsDevicesSection />);
    expect(screen.queryByRole("list")).not.toBeInTheDocument();

    const error = useQueryErrorStub();
    vi.mocked(useSessions).mockReturnValue(error as any);
    rerender(<SettingsDevicesSection />);
    expect(screen.getByText("Couldn't load your devices.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(error.refetch).toHaveBeenCalled();
  });

  it("lists this device first, marked, then the others with readable names", () => {
    render(<SettingsDevicesSection />);
    const [first, second, third] = screen.getAllByRole("listitem");
    expect(within(first!).getByText("Chrome on macOS")).toBeInTheDocument();
    expect(within(first!).getByText("This device")).toBeInTheDocument();
    expect(within(second!).getByText("Safari on iPhone")).toBeInTheDocument();
    expect(within(second!).getByText(/^Last active Dec 18, 2026/)).toBeInTheDocument();
    expect(within(third!).getByText("Unknown device")).toBeInTheDocument();
  });

  it("offers sign-out on the other devices only", () => {
    render(<SettingsDevicesSection />);
    const [first] = screen.getAllByRole("listitem");
    expect(within(first!).queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Sign out/ })).toHaveLength(2);
  });

  it("signs another device out and says so", async () => {
    const user = userEvent.setup();
    revoke.mutate.mockImplementation((_id, opts: { onSuccess: () => void }) => opts.onSuccess());
    render(<SettingsDevicesSection />);
    await user.click(screen.getByRole("button", { name: "Sign out Safari on iPhone" }));
    expect(revoke.mutate).toHaveBeenCalledWith("phone", expect.anything());
    expect(toast.success).toHaveBeenCalledWith("Device signed out");
    revoke.mutate.mockReset();
  });

  it("shows only the device being signed out as busy", () => {
    Object.assign(revoke, { isPending: true, variables: "phone" });
    render(<SettingsDevicesSection />);
    expect(screen.getByRole("button", { name: "Sign out Safari on iPhone" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Sign out Safari on iPhone" })).toHaveTextContent(
      "Signing out…",
    );
    expect(screen.getByRole("button", { name: "Sign out Unknown device" })).toBeEnabled();
  });

  it("names a device by what it can read when the user agent is partial", () => {
    vi.mocked(useSessions).mockReturnValue(
      useQueryStub([makeSession({ id: "w", userAgent: "SomeApp/1.0 (Windows NT 10.0)" })]) as any,
    );
    render(<SettingsDevicesSection />);
    expect(screen.getByText("Windows")).toBeInTheDocument();
  });
});
