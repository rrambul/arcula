import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { NotificationBell } from "./notification-bell";

const { mockPush } = vi.hoisted(() => ({ mockPush: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mockPush }) }));

const { useNotifications } = vi.hoisted(() => ({ useNotifications: vi.fn() }));
vi.mock("./use-notifications", () => ({ useNotifications }));

const notifs = [
  {
    id: "n1",
    severity: "danger",
    href: "/credit-cards",
    messageKey: "testMsgA",
    values: {},
    signature: "sigA",
  },
  {
    id: "n2",
    severity: "warning",
    href: "/transactions",
    messageKey: "testMsgB",
    values: {},
    signature: "sigB",
  },
];

let dismiss: ReturnType<typeof vi.fn>;

function stub(notifications: unknown[]) {
  useNotifications.mockReturnValue({ notifications, dismiss });
}

beforeEach(() => {
  vi.clearAllMocks();
  dismiss = vi.fn();
  stub([]);
});

describe("NotificationBell", () => {
  it("shows the empty state when there are no notifications", () => {
    render(<NotificationBell />);
    fireEvent.click(screen.getByRole("button"));
    expect(screen.getByText("You're all caught up.")).toBeInTheDocument();
  });

  it("shows a count badge and lists notifications when opened", () => {
    stub(notifs);
    render(<NotificationBell />);
    expect(screen.getByText("2")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button"));
    expect(screen.getByText("testMsgA")).toBeInTheDocument();
    expect(screen.getByText("testMsgB")).toBeInTheDocument();
  });

  it("navigates to the notification href and closes on click", () => {
    stub(notifs);
    render(<NotificationBell />);
    fireEvent.click(screen.getByRole("button"));
    fireEvent.click(screen.getByText("testMsgA"));
    expect(mockPush).toHaveBeenCalledWith("/credit-cards");
    expect(screen.queryByText("testMsgB")).not.toBeInTheDocument();
  });

  it("dismisses a single notification via its dismiss button", () => {
    stub(notifs);
    render(<NotificationBell />);
    fireEvent.click(screen.getByRole("button"));
    fireEvent.click(screen.getAllByLabelText("Dismiss")[0]!);
    expect(dismiss).toHaveBeenCalledWith("sigA");
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("dismisses every notification via clear all", () => {
    stub(notifs);
    render(<NotificationBell />);
    fireEvent.click(screen.getByRole("button"));
    fireEvent.click(screen.getByText("Clear all"));
    expect(dismiss).toHaveBeenCalledWith("sigA");
    expect(dismiss).toHaveBeenCalledWith("sigB");
  });

  it("hides clear all when there are no notifications", () => {
    render(<NotificationBell />);
    fireEvent.click(screen.getByRole("button"));
    expect(screen.queryByText("Clear all")).not.toBeInTheDocument();
  });

  it("caps the badge at 9+", () => {
    stub(
      Array.from({ length: 12 }, (_, i) => ({
        id: `n${i}`,
        severity: "info",
        href: "/",
        messageKey: "m",
        values: {},
        signature: `s${i}`,
      })),
    );
    render(<NotificationBell />);
    expect(screen.getByText("9+")).toBeInTheDocument();
  });
});
