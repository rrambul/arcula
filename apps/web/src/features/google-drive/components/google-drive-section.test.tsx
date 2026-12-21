import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { GoogleDriveStatus } from "@arcula/shared-types";
import { useQueryStub, useQueryLoadingStub, useQueryErrorStub } from "@/test-utils";
import { GoogleDriveSection } from "./google-drive-section";

const { toastSuccess } = vi.hoisted(() => ({ toastSuccess: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: toastSuccess, error: vi.fn() } }));

const stubs = vi.hoisted(() => ({
  start: { mutate: vi.fn(), reset: vi.fn(), isPending: false, isSuccess: false },
  update: { mutate: vi.fn(), isPending: false },
  sync: { mutate: vi.fn(), isPending: false },
  disconnect: { mutate: vi.fn(), isPending: false },
}));

vi.mock("../api/use-google-drive", () => ({
  useGoogleDriveStatus: vi.fn(),
  useStartGoogleDriveConnect: () => stubs.start,
  useUpdateGoogleDrive: () => stubs.update,
  useSyncGoogleDrive: () => stubs.sync,
  useDisconnectGoogleDrive: () => stubs.disconnect,
}));

import { useGoogleDriveStatus } from "../api/use-google-drive";
const mockStatus = vi.mocked(useGoogleDriveStatus);

const connected: GoogleDriveStatus = {
  available: true,
  connected: true,
  googleEmail: "sam@gmail.com",
  autoSync: true,
  status: "ACTIVE",
  lastSyncedAt: "2026-10-29T15:04:00.000Z",
  lastError: null,
  folderUrl: "https://drive.google.com/drive/folders/f1",
  syncedMonths: 3,
};

const notConnected: GoogleDriveStatus = {
  ...connected,
  connected: false,
  googleEmail: null,
  status: null,
  lastSyncedAt: null,
  folderUrl: null,
  syncedMonths: 0,
};

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(stubs.start, { isPending: false, isSuccess: false });
  stubs.sync.isPending = false;
  mockStatus.mockReturnValue(useQueryStub(connected) as any);
});

describe("GoogleDriveSection", () => {
  it("shows a skeleton while loading and a retry on error", async () => {
    const user = userEvent.setup();
    mockStatus.mockReturnValue(useQueryLoadingStub() as any);
    const { rerender } = render(<GoogleDriveSection />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();

    const errorStub = useQueryErrorStub("down");
    mockStatus.mockReturnValue(errorStub as any);
    rerender(<GoogleDriveSection />);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(errorStub.refetch).toHaveBeenCalled();
  });

  it("says when the server has no Google client", () => {
    mockStatus.mockReturnValue(useQueryStub({ ...notConnected, available: false }) as any);
    render(<GoogleDriveSection />);
    expect(screen.getByText("Google Drive sync is not set up on this server.")).toBeInTheDocument();
  });

  it("sends the browser to Google's consent screen", async () => {
    const user = userEvent.setup();
    mockStatus.mockReturnValue(useQueryStub(notConnected) as any);
    const assign = vi.fn();
    vi.stubGlobal("location", { assign });
    render(<GoogleDriveSection />);

    await user.click(screen.getByRole("button", { name: "Connect Google Drive" }));
    const [, options] = stubs.start.mutate.mock.calls[0]!;
    options.onSuccess({ url: "https://accounts.google.com/x" });

    expect(assign).toHaveBeenCalledWith("https://accounts.google.com/x");
    vi.unstubAllGlobals();
  });

  it("keeps the connect button disabled until the browser has left", () => {
    mockStatus.mockReturnValue(useQueryStub(notConnected) as any);
    stubs.start.isSuccess = true;
    render(<GoogleDriveSection />);
    expect(screen.getByRole("button", { name: "Opening Google…" })).toBeDisabled();
  });

  it("frees the connect button when the browser restores the page from its cache", () => {
    mockStatus.mockReturnValue(useQueryStub(notConnected) as any);
    render(<GoogleDriveSection />);

    window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: false }));
    expect(stubs.start.reset).not.toHaveBeenCalled();
    window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true }));
    expect(stubs.start.reset).toHaveBeenCalledTimes(1);
  });

  it("shows the account, the last sync, the month count and the folder link", () => {
    render(<GoogleDriveSection />);
    expect(screen.getByText("Connected as sam@gmail.com")).toBeInTheDocument();
    expect(screen.getByText(/Last sync: .* · 3 months in Drive/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open folder/ })).toHaveAttribute(
      "href",
      "https://drive.google.com/drive/folders/f1",
    );
  });

  it("syncs now and reports how many months it wrote", async () => {
    const user = userEvent.setup();
    render(<GoogleDriveSection />);
    await user.click(screen.getByRole("button", { name: "Sync now" }));

    const [, options] = stubs.sync.mutate.mock.calls[0]!;
    options.onSuccess({ synced: 12, remaining: 2 });
    expect(toastSuccess).toHaveBeenCalledWith(
      "12 months synced. 2 more months follow on the next sync.",
    );
  });

  it("turns automatic sync off", async () => {
    const user = userEvent.setup();
    render(<GoogleDriveSection />);
    await user.click(screen.getByRole("switch", { name: "Automatic sync" }));

    const [input, options] = stubs.update.mutate.mock.calls[0]!;
    expect(input).toEqual({ autoSync: false });
    options.onSuccess();
    expect(toastSuccess).toHaveBeenCalledWith("Automatic sync is off");
  });

  it("asks to connect again when access was revoked, and shows the last error otherwise", async () => {
    const user = userEvent.setup();
    mockStatus.mockReturnValue(
      useQueryStub({ ...connected, status: "REVOKED", lastError: "x" }) as any,
    );
    const { rerender } = render(<GoogleDriveSection />);
    expect(screen.getByRole("alert")).toHaveTextContent("Google no longer accepts");
    const toggle = screen.getByRole("switch", { name: "Automatic sync" });
    expect(toggle).toBeDisabled();
    // Revoked access syncs nothing, so the switch does not read as on.
    expect(toggle).not.toBeChecked();
    await user.click(screen.getByRole("button", { name: "Connect again" }));
    expect(stubs.start.mutate).toHaveBeenCalled();

    mockStatus.mockReturnValue(useQueryStub({ ...connected, lastError: "HTTP 500" }) as any);
    rerender(<GoogleDriveSection />);
    // A cause we cannot explain: plain words, the raw text behind Details.
    expect(screen.getByText("The last sync failed.")).toBeInTheDocument();
    expect(screen.getByText("Details")).toBeInTheDocument();
    expect(screen.getByText("HTTP 500")).toBeInTheDocument();

    mockStatus.mockReturnValue(
      useQueryStub({
        ...connected,
        lastError: "Request had insufficient authentication scopes. (403)",
      }) as any,
    );
    rerender(<GoogleDriveSection />);
    expect(screen.getByText(/Google did not give Arcula the access it needs/)).toBeInTheDocument();
    expect(screen.queryByText("Details")).not.toBeInTheDocument();
  });

  it("warns that edits in the sheets are lost, as a notice", () => {
    render(<GoogleDriveSection />);
    expect(screen.getByRole("note")).toHaveTextContent(/changes you make in them are lost/);
  });

  it("confirms before disconnecting", async () => {
    const user = userEvent.setup();
    render(<GoogleDriveSection />);
    await user.click(screen.getByRole("button", { name: "Disconnect" }));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Disconnect Google Drive?")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Disconnect" }));
    const [, options] = stubs.disconnect.mutate.mock.calls[0]!;
    act(() => {
      options.onSuccess();
    });

    expect(toastSuccess).toHaveBeenCalledWith("Google Drive disconnected");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes the dialog on Cancel without disconnecting", async () => {
    const user = userEvent.setup();
    render(<GoogleDriveSection />);
    await user.click(screen.getByRole("button", { name: "Disconnect" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(stubs.disconnect.mutate).not.toHaveBeenCalled();
  });
});
