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
const revokeOthers = vi.hoisted(() => ({ mutate: vi.fn(), isPending: false }));
vi.mock("../api/use-sessions", () => ({
  useSessions: vi.fn(),
  useRevokeSession: () => revoke,
  useRevokeOtherSessions: () => revokeOthers,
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
  revokeOthers.isPending = false;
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
    expect(
      screen.getAllByRole("listitem").flatMap((li) => within(li).queryAllByRole("button")),
    ).toHaveLength(2);
  });

  it("signs every other device out at once and says how many", async () => {
    const user = userEvent.setup();
    revokeOthers.mutate.mockImplementation((_v, opts: { onSuccess: () => void }) =>
      opts.onSuccess(),
    );
    render(<SettingsDevicesSection />);
    await user.click(screen.getByRole("button", { name: "Sign out all other devices" }));
    expect(revokeOthers.mutate).toHaveBeenCalledTimes(1);
    expect(toast.success).toHaveBeenCalledWith("2 other devices signed out");
    revokeOthers.mutate.mockReset();
  });

  it("shows the bulk sign-out busy while it runs", () => {
    revokeOthers.isPending = true;
    render(<SettingsDevicesSection />);
    expect(screen.getByRole("button", { name: "Signing out…" })).toBeDisabled();
  });

  it("offers no bulk sign-out with one other device or none", () => {
    vi.mocked(useSessions).mockReturnValue(useQueryStub([here, phone]) as any);
    const { unmount } = render(<SettingsDevicesSection />);
    expect(
      screen.queryByRole("button", { name: "Sign out all other devices" }),
    ).not.toBeInTheDocument();
    unmount();
    vi.mocked(useSessions).mockReturnValue(useQueryStub([here]) as any);
    render(<SettingsDevicesSection />);
    expect(
      screen.queryByRole("button", { name: "Sign out all other devices" }),
    ).not.toBeInTheDocument();
  });

  it("shows the first five devices, this one first, until Show all", async () => {
    const user = userEvent.setup();
    const many = Array.from({ length: 19 }, (_, i) =>
      makeSession({
        id: `mac-${i}`,
        lastActiveAt: new Date(Date.UTC(2026, 11, 1 + i)).toISOString(),
      }),
    );
    vi.mocked(useSessions).mockReturnValue(useQueryStub([...many, here]) as any);
    render(<SettingsDevicesSection />);
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(5);
    expect(within(items[0]!).getByText("This device")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Show all 20 devices" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(20);
    expect(screen.queryByRole("button", { name: /^Show all/ })).not.toBeInTheDocument();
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
