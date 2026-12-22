import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Sidebar } from "./sidebar";
import { GlobalSearch } from "./global-search";
import { LATEST_CHANGELOG_VERSION } from "@/features/changelog";
import { signOut } from "@/lib/auth/auth-api";
import { clearLocalUserData } from "@/lib/clear-user-data";
import { useUiStore } from "@/lib/stores/ui-store";

const { mockPush, mockQueryClient } = vi.hoisted(() => ({
  mockPush: vi.fn(),
  mockQueryClient: { clear: vi.fn() },
}));

vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-query")>()),
  useQueryClient: () => mockQueryClient,
}));
vi.mock("@/lib/clear-user-data", () => ({ clearLocalUserData: vi.fn() }));
vi.mock("@/lib/auth/auth-api", () => ({ signOut: vi.fn() }));

vi.mock("next/navigation", () => ({
  usePathname: vi.fn(() => "/"),
  useRouter: vi.fn(() => ({ push: mockPush })),
}));

vi.mock("@/features/notifications", () => ({
  NotificationBell: () => <div data-testid="notification-bell" />,
}));

vi.mock("@/features/feedback", () => ({
  FeedbackMenuItem: () => null,
}));

// The results query five features; this file only counts dialogs.
vi.mock("./global-search-results", () => ({ GlobalSearchResults: () => null }));

vi.mock("@/features/profile", () => ({
  useProfile: () => ({ data: { displayName: "Sam Doe" } }),
}));

import { usePathname } from "next/navigation";
const mockUsePathname = vi.mocked(usePathname);

beforeEach(() => {
  vi.clearAllMocks();
  mockUsePathname.mockReturnValue("/");
  localStorage.clear();
});

/**
 * Settings, feedback, theme and sign-out live behind the account row.
 * The rail and the drawer render one toggle each but share the open state, so
 * one click opens both — clicking every toggle would close it again.
 */
async function openAccountMenu(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getAllByRole("button", { name: "Account & settings" })[0]!);
}

describe("Sidebar", () => {
  it("renders all navigation items", () => {
    render(<Sidebar />);
    expect(screen.getAllByText("Dashboard")).toHaveLength(3); // mobile drawer + desktop + bottom nav
    expect(screen.getAllByText("Transactions")).toHaveLength(3); // mobile drawer + desktop + bottom nav
    expect(screen.getAllByText("Credit Cards")).toHaveLength(2);
    expect(screen.getAllByText("Installments")).toHaveLength(2);
    expect(screen.getAllByText("Goals")).toHaveLength(2);
    expect(screen.getAllByText("Investments")).toHaveLength(2);
    expect(screen.getAllByText("Wishlist")).toHaveLength(2);
    expect(screen.getAllByText("Categories")).toHaveLength(2);
  });

  it("brings the current page's link into view, so it never hides under the fade", () => {
    mockUsePathname.mockReturnValue("/purchase-lists/abc");
    const scrolled: Element[] = [];
    const spy = vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(function (
      this: Element,
    ) {
      scrolled.push(this);
    });
    render(<Sidebar />);
    expect(scrolled.length).toBeGreaterThan(0);
    for (const link of scrolled) expect(link).toHaveAttribute("href", "/purchase-lists");
    spy.mockRestore();
  });

  it("shows the signed-in user's name in the footer", () => {
    render(<Sidebar />);
    expect(screen.getAllByText("Sam Doe").length).toBeGreaterThan(0);
  });

  it("renders mobile bottom-nav More button", () => {
    render(<Sidebar />);
    expect(screen.getByLabelText("More")).toBeInTheDocument();
  });

  it("opens mobile drawer when More clicked", async () => {
    const user = userEvent.setup();
    render(<Sidebar />);
    await user.click(screen.getByLabelText("More"));
    expect(screen.getByLabelText("Close menu")).toBeInTheDocument();
  });

  it("takes the closed mobile drawer out of the tab order", async () => {
    const user = userEvent.setup();
    render(<Sidebar />);
    const drawer = () =>
      screen.getByLabelText("Close menu", { selector: "button" }).closest("aside");
    // Closed, the drawer is inert: its links can't take focus off screen.
    expect(screen.getAllByText("Dashboard")[0]!.closest("aside")).toHaveAttribute("inert");
    await user.click(screen.getByLabelText("More"));
    expect(drawer()).not.toHaveAttribute("inert");
  });

  it("closes mobile drawer when close button clicked", async () => {
    const user = userEvent.setup();
    render(<Sidebar />);
    await user.click(screen.getByLabelText("More"));
    await user.click(screen.getByLabelText("Close menu"));
    expect(screen.getByLabelText("More")).toBeInTheDocument();
  });

  it("renders collapse/expand button for desktop sidebar", () => {
    render(<Sidebar />);
    expect(screen.getByLabelText("Collapse sidebar")).toBeInTheDocument();
  });

  it("toggles desktop sidebar collapse state", async () => {
    const user = userEvent.setup();
    render(<Sidebar />);
    await user.click(screen.getByLabelText("Collapse sidebar"));
    expect(screen.getByLabelText("Expand sidebar")).toBeInTheDocument();
  });

  it("renders a Help & Learn link to /learn in the footer", () => {
    render(<Sidebar />);
    const links = screen.getAllByRole("link", { name: "Help & guides" });
    expect(links.length).toBeGreaterThan(0);
    expect(links.some((l) => l.getAttribute("href") === "/learn")).toBe(true);
  });

  it("renders logout button", async () => {
    const user = userEvent.setup();
    render(<Sidebar />);
    await openAccountMenu(user);
    expect(screen.getAllByText("Logout").length).toBeGreaterThan(0);
  });

  it("names the icon-only logout button when the rail is collapsed", async () => {
    const user = userEvent.setup();
    render(<Sidebar />);
    await user.click(screen.getByLabelText("Collapse sidebar"));
    await openAccountMenu(user);
    expect(screen.getAllByRole("button", { name: "Logout" }).length).toBeGreaterThan(0);
  });

  it("signs out, clears cached user data and hard-navigates to /login", async () => {
    const user = userEvent.setup();
    const assign = vi.spyOn(window.location, "assign").mockImplementation(() => {});
    vi.mocked(signOut).mockResolvedValue(undefined);
    try {
      render(<Sidebar />);
      await openAccountMenu(user);
      await user.click(screen.getAllByText("Logout")[0]!);

      await waitFor(() => expect(assign).toHaveBeenCalledWith("/login"));
      expect(signOut).toHaveBeenCalledTimes(1);
      expect(clearLocalUserData).toHaveBeenCalledWith(mockQueryClient);
      // Hard navigation, not a client-side push, so the in-memory cache dies with the page.
      expect(mockPush).not.toHaveBeenCalled();
    } finally {
      assign.mockRestore();
    }
  });

  it("still forgets the session and leaves when the sign-out request fails", async () => {
    const user = userEvent.setup();
    const assign = vi.spyOn(window.location, "assign").mockImplementation(() => {});
    vi.mocked(signOut).mockRejectedValue(new TypeError("offline"));
    try {
      render(<Sidebar />);
      await openAccountMenu(user);
      await user.click(screen.getAllByText("Logout")[0]!);

      await waitFor(() => expect(assign).toHaveBeenCalledWith("/login"));
      expect(clearLocalUserData).toHaveBeenCalledWith(mockQueryClient);
    } finally {
      assign.mockRestore();
    }
  });

  describe("account menu", () => {
    it("keeps settings, feedback and sign-out folded away by default", () => {
      render(<Sidebar />);
      expect(screen.queryByRole("link", { name: "Settings" })).not.toBeInTheDocument();
      expect(screen.queryByText("Logout")).not.toBeInTheDocument();
    });

    it("reveals them when the account row is clicked, and folds them back", async () => {
      const user = userEvent.setup();
      render(<Sidebar />);
      const toggle = screen.getAllByRole("button", { name: "Account & settings" })[0]!;
      await user.click(toggle);
      expect(screen.getAllByRole("link", { name: "Settings" }).length).toBeGreaterThan(0);
      expect(toggle).toHaveAttribute("aria-expanded", "true");

      await user.click(toggle);
      expect(screen.queryByRole("link", { name: "Settings" })).not.toBeInTheDocument();
    });

    it("keeps the notification bell out of the fold", () => {
      // Mocked to a marker below so its position can be asserted without the
      // real bell's data dependencies.
      render(<Sidebar />);
      expect(screen.getAllByTestId("notification-bell").length).toBeGreaterThan(0);
    });
  });

  it("highlights active route", () => {
    mockUsePathname.mockReturnValue("/transactions");
    render(<Sidebar />);
    const transactionLinks = screen.getAllByText("Transactions");
    const hasActive = transactionLinks.some((link) =>
      link.closest("a")?.className.includes("bg-primary"),
    );
    expect(hasActive).toBe(true);
  });

  it("renders the Arcula brand", () => {
    render(<Sidebar />);
    expect(screen.getAllByText("Arcula").length).toBeGreaterThan(0);
  });

  it.each(["/", "/transactions", "/funds"])(
    "quick-add opens the new-transaction form over %s without navigating",
    async (path) => {
      const user = userEvent.setup();
      mockUsePathname.mockReturnValue(path);
      render(<Sidebar />);
      await user.click(screen.getAllByRole("button", { name: /quick add/i })[0]!);
      expect(useUiStore.getState().newTransaction).toMatchObject({ open: true, quick: true });
      expect(mockPush).not.toHaveBeenCalled();
    },
  );

  it("opens the short form from the phone's centre '+' too", async () => {
    const user = userEvent.setup();
    render(<Sidebar />);
    const bottomNav = screen.getByRole("navigation", { name: "Quick navigation" });
    await user.click(within(bottomNav).getByRole("button", { name: /quick add/i }));
    expect(useUiStore.getState().newTransaction).toMatchObject({ open: true, quick: true });
  });

  // The rail and the phone drawer both render the nav: a dialog in each used
  // to stack two on one keypress.
  it("opens exactly one search dialog on ⌘K, and one from the search field", async () => {
    const user = userEvent.setup();
    render(
      <>
        <Sidebar />
        <GlobalSearch />
      </>,
    );
    await user.keyboard("{Meta>}k{/Meta}");
    expect(screen.getAllByRole("dialog")).toHaveLength(1);

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(screen.getAllByRole("button", { name: "Search" })[0]!);
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
  });

  it("renders a mobile bottom nav with quick-add, more, and top destinations", () => {
    render(<Sidebar />);
    const bottomNav = screen.getByRole("navigation", { name: "Quick navigation" });
    expect(within(bottomNav).getByRole("button", { name: /quick add/i })).toBeInTheDocument();
    expect(within(bottomNav).getByRole("button", { name: "More" })).toBeInTheDocument();
    expect(within(bottomNav).getByRole("link", { name: "Dashboard" })).toBeInTheDocument();
    expect(within(bottomNav).getByRole("link", { name: "Transactions" })).toBeInTheDocument();
  });

  it("opens the drawer from the bottom nav 'More' button", async () => {
    const user = userEvent.setup();
    render(<Sidebar />);
    await user.click(screen.getByRole("button", { name: "More" }));
    expect(screen.getByLabelText("Close menu")).toBeInTheDocument();
  });

  it("announces unseen releases on the What's new link", () => {
    render(<Sidebar />);
    const links = screen.getAllByRole("link", { name: /What's new.*New updates available/ });
    expect(links.length).toBeGreaterThan(0);
    expect(links[0]).toHaveAttribute("href", "/changelog");
  });

  it("names the changelog link 'What's new' once the latest release has been seen", () => {
    localStorage.setItem("arcula:changelog:last-seen-version", LATEST_CHANGELOG_VERSION!);
    render(<Sidebar />);
    expect(screen.getAllByRole("link", { name: /What's new/ }).length).toBeGreaterThan(0);
    expect(screen.queryAllByRole("link", { name: /New updates available/ })).toHaveLength(0);
  });

  // Help and the changelog used to hide in the folded account menu or behind
  // a bare version string; they stay in view now, the rail included.
  it("keeps Help & Learn and What's new in view with the account menu folded", async () => {
    const user = userEvent.setup();
    render(<Sidebar />);
    expect(screen.getAllByRole("link", { name: "Help & guides" }).length).toBeGreaterThan(0);
    await user.click(screen.getByLabelText("Collapse sidebar"));
    const rail = screen.getByLabelText("Expand sidebar").closest("aside")!;
    expect(within(rail).getByRole("link", { name: "Help & guides" })).toHaveAttribute(
      "href",
      "/learn",
    );
    expect(within(rail).getByRole("link", { name: /What's new/ })).toHaveAttribute(
      "href",
      "/changelog",
    );
  });
});
