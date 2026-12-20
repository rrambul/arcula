import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { GoogleDriveCallback } from "./google-drive-callback";

const { replace, toastSuccess, params } = vi.hoisted(() => ({
  replace: vi.fn(),
  toastSuccess: vi.fn(),
  params: { value: new URLSearchParams() },
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => params.value,
}));
vi.mock("sonner", () => ({ toast: { success: toastSuccess, error: vi.fn() } }));

const stubs = vi.hoisted(() => ({
  connect: { mutate: vi.fn(), isSuccess: false, error: null as Error | null },
  sync: { mutate: vi.fn() },
  start: { mutate: vi.fn(), isPending: false, isSuccess: false },
}));
vi.mock("../api/use-google-drive", () => ({
  useConnectGoogleDrive: () => stubs.connect,
  useSyncGoogleDrive: () => stubs.sync,
  useStartGoogleDriveConnect: () => stubs.start,
}));

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(stubs.connect, { isSuccess: false, error: null });
  params.value = new URLSearchParams("code=c-1&state=s-1");
});

describe("GoogleDriveCallback", () => {
  it("sends the code once, even under Strict Mode, then syncs and returns to Settings", () => {
    render(
      <StrictMode>
        <GoogleDriveCallback />
      </StrictMode>,
    );
    expect(screen.getByText("Finishing the connection…")).toBeInTheDocument();
    expect(stubs.connect.mutate).toHaveBeenCalledTimes(1);
    expect(stubs.connect.mutate.mock.calls[0]![0]).toEqual({ code: "c-1", state: "s-1" });

    stubs.connect.mutate.mock.calls[0]![1].onSuccess();
    expect(stubs.sync.mutate).toHaveBeenCalledTimes(1);
    stubs.sync.mutate.mock.calls[0]![1].onSettled();

    expect(toastSuccess).toHaveBeenCalledWith("Google Drive connected");
    expect(replace).toHaveBeenCalledWith("/settings#google-drive");
  });

  it("says it is making the sheets once connected", () => {
    stubs.connect.isSuccess = true;
    render(<GoogleDriveCallback />);
    expect(screen.getByText("Connected. Making your monthly spreadsheets…")).toBeInTheDocument();
  });

  it("explains a cancelled consent screen and calls nothing", () => {
    params.value = new URLSearchParams("error=access_denied");
    render(<GoogleDriveCallback />);

    expect(screen.getByText("Could not connect Google Drive")).toBeInTheDocument();
    expect(
      screen.getByText("You closed Google's permission screen, so nothing was connected."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to settings" })).toHaveAttribute(
      "href",
      "/settings#google-drive",
    );
    expect(stubs.connect.mutate).not.toHaveBeenCalled();
  });

  it("is the page's h1 and announces its progress", () => {
    render(<GoogleDriveCallback />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Connecting Google Drive" }),
    ).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("Finishing the connection…");
  });

  it("starts the connection again from a failure", () => {
    params.value = new URLSearchParams("error=access_denied");
    const assign = vi.spyOn(window.location, "assign").mockImplementation(() => {});
    try {
      render(<GoogleDriveCallback />);
      screen.getByRole("button", { name: "Try again" }).click();
      expect(stubs.start.mutate).toHaveBeenCalledTimes(1);
      stubs.start.mutate.mock.calls[0]![1].onSuccess({ url: "https://accounts.google.com/x" });
      expect(assign).toHaveBeenCalledWith("https://accounts.google.com/x");
    } finally {
      assign.mockRestore();
    }
  });

  it("explains an incomplete link", () => {
    params.value = new URLSearchParams("code=c-1");
    render(<GoogleDriveCallback />);
    expect(
      screen.getByText("The link back from Google is incomplete. Start again from Settings."),
    ).toBeInTheDocument();
    expect(stubs.connect.mutate).not.toHaveBeenCalled();
  });

  it("shows the API's reason when the connection fails", () => {
    stubs.connect.error = new Error("The Google Drive permission was not granted");
    render(<GoogleDriveCallback />);
    expect(
      screen.getByText(
        "Google did not accept the connection: The Google Drive permission was not granted",
      ),
    ).toBeInTheDocument();
  });
});
