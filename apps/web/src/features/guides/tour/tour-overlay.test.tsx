import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useIsMobile } from "@/hooks/use-mobile";

// Exercise the real overlay via the real provider.
vi.unmock("@/features/guides/tour/tour-provider");

import { TourProvider, useTour } from "./tour-provider";
import { TourOverlay } from "./tour-overlay";
import type { TourStep } from "./tour-content";

function Launcher() {
  const { startTour } = useTour();
  return <button onClick={() => startTour("installments")}>start</button>;
}

const mockUseIsMobile = vi.mocked(useIsMobile);

describe("TourOverlay mobile branch", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
  });

  it("pins the step card as a bottom sheet on mobile", async () => {
    const user = userEvent.setup();
    mockUseIsMobile.mockReturnValue(true);
    render(
      <TourProvider>
        <Launcher />
      </TourProvider>,
    );

    await user.click(screen.getByText("start"));

    const dialog = screen.getByRole("dialog");
    // Bottom-sheet styling: pinned to the viewport bottom above the bottom-nav.
    expect(dialog).toHaveStyle({ position: "fixed", bottom: "80px" });
    expect(screen.getByText("Add an installment purchase")).toBeInTheDocument();
  });
});

// ---- Direct overlay rendering: full control over props/geometry ----

const STEPS: TourStep[] = [
  { title: "Intro", body: "First body" },
  { title: "Middle", body: "Second body" },
  { title: "Outro", body: "Third body" },
];

function renderOverlay(stepIndex: number, steps: TourStep[] = STEPS) {
  const handlers = { onNext: vi.fn(), onBack: vi.fn(), onEnd: vi.fn() };
  render(<TourOverlay steps={steps} stepIndex={stepIndex} {...handlers} />);
  return handlers;
}

describe("TourOverlay keyboard + structure (desktop, no anchor)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseIsMobile.mockReturnValue(false);
  });

  it("renders the current step's title, body, and a centered un-anchored card", () => {
    renderOverlay(1);
    const dialog = screen.getByRole("dialog");
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText("Middle")).toBeInTheDocument();
    expect(screen.getByText("Second body")).toBeInTheDocument();
    // No anchor: the card centers itself.
    expect(dialog).toHaveStyle({ position: "fixed", transform: "translate(-50%, -50%)" });
  });

  it("renders nothing when the step index is out of range", () => {
    renderOverlay(9);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("advances, goes back, and ends via the keyboard", async () => {
    const user = userEvent.setup();
    const h = renderOverlay(1);
    await user.keyboard("{ArrowRight}");
    expect(h.onNext).toHaveBeenCalledTimes(1);

    // Enter on the card (not a button) also advances.
    await user.keyboard("{Enter}");
    expect(h.onNext).toHaveBeenCalledTimes(2);

    await user.keyboard("{ArrowLeft}");
    expect(h.onBack).toHaveBeenCalledTimes(1);

    await user.keyboard("{Escape}");
    expect(h.onEnd).toHaveBeenCalledTimes(1);
  });

  it("lets buttons handle their own Enter (does not double-advance)", async () => {
    const user = userEvent.setup();
    const h = renderOverlay(1);
    screen.getByRole("button", { name: "Next" }).focus();
    await user.keyboard("{Enter}");
    // A real Enter on the button clicks it once; the card's key handler must not add a second.
    expect(h.onNext).toHaveBeenCalledTimes(1);
  });

  it("traps Tab focus inside the card, wrapping both directions", async () => {
    const user = userEvent.setup();
    // A focusable outside the card: a real Tab would reach it if the trap let go.
    render(
      <>
        <button type="button">outside</button>
        <TourOverlay
          steps={STEPS}
          stepIndex={1}
          onNext={vi.fn()}
          onBack={vi.fn()}
          onEnd={vi.fn()}
        />
      </>,
    );
    const dialog = screen.getByRole("dialog");
    const buttons = within(dialog).getAllByRole("button");
    const first = buttons[0]!;
    const last = buttons[buttons.length - 1]!;

    last.focus();
    await user.tab();
    expect(document.activeElement).toBe(first);

    first.focus();
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(last);
  });

  it("hides Back on the first step and labels the action Next", () => {
    renderOverlay(0);
    expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next" })).toBeInTheDocument();
  });

  it("shows Back and labels the action Done on the last step", () => {
    renderOverlay(2);
    expect(screen.getByRole("button", { name: "Back" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Done" })).toBeInTheDocument();
  });

  it("invokes the handlers from the footer buttons", async () => {
    const user = userEvent.setup();
    const h = renderOverlay(1);
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(h.onBack).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(h.onNext).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "Skip tour" }));
    expect(h.onEnd).toHaveBeenCalledTimes(1);
  });

  it("renders a single Skip tour button", () => {
    renderOverlay(0);
    expect(screen.getAllByRole("button", { name: /skip/i })).toHaveLength(1);
  });

  it("ends the tour when the dimmed backdrop is clicked (no spotlight)", async () => {
    const user = userEvent.setup();
    const h = renderOverlay(1);
    // No accessible handle: the backdrop is an aria-hidden click target with no role or label.
    const backdrop = document.querySelector(".bg-black\\/60");
    expect(backdrop).toBeInTheDocument();
    await user.click(backdrop!);
    expect(h.onEnd).toHaveBeenCalledTimes(1);
  });
});

describe("TourOverlay anchored placement (desktop)", () => {
  let origW: number;
  let origH: number;

  function rect(over: Partial<DOMRect>): DOMRect {
    const r = { top: 0, left: 0, width: 0, height: 0, right: 0, bottom: 0, x: 0, y: 0, ...over };
    return { ...r, toJSON: () => r };
  }

  function renderAnchored(anchorRect: DOMRect, placement?: TourStep["placement"]) {
    const handlers = { onNext: vi.fn(), onBack: vi.fn(), onEnd: vi.fn() };
    const steps: TourStep[] = [{ anchor: "geo", title: "Geo", body: "Body", placement }];
    render(
      <div>
        <div
          data-tour="geo"
          ref={(el) => {
            if (el) {
              el.getBoundingClientRect = () => anchorRect;
              el.scrollIntoView = () => {};
            }
          }}
        />
        <TourOverlay steps={steps} stepIndex={0} {...handlers} />
      </div>,
    );
    return handlers;
  }

  beforeEach(() => {
    vi.clearAllMocks();
    mockUseIsMobile.mockReturnValue(false);
    origW = window.innerWidth;
    origH = window.innerHeight;
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 1024 });
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 768 });
    // Run measure() synchronously so the computed position is settled after render.
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    });
    vi.stubGlobal("cancelAnimationFrame", () => {});
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
  });

  afterEach(() => {
    Object.defineProperty(window, "innerWidth", { configurable: true, value: origW });
    Object.defineProperty(window, "innerHeight", { configurable: true, value: origH });
    vi.unstubAllGlobals();
  });

  it("renders a spotlight cut-out over the anchor", () => {
    renderAnchored(rect({ top: 300, left: 300, width: 100, height: 40 }), "bottom");
    // The spotlight box-shadow dims everything except the anchor rect.
    // No accessible handle: the spotlight is an aria-hidden div known only by its inline style.
    const spotlight = document.querySelector('[style*="9999px"]');
    expect(spotlight).toBeInTheDocument();
  });

  it("places the card below the anchor for placement=bottom", () => {
    renderAnchored(rect({ top: 300, left: 300, width: 100, height: 40 }), "bottom");
    expect(screen.getByRole("dialog")).toHaveStyle({ top: "352px", left: "190px" });
  });

  it("places the card above the anchor for placement=top", () => {
    renderAnchored(rect({ top: 300, left: 300, width: 100, height: 40 }), "top");
    expect(screen.getByRole("dialog")).toHaveStyle({ top: "288px" });
  });

  it("auto-places below when there is room beneath the anchor", () => {
    renderAnchored(rect({ top: 300, left: 300, width: 100, height: 40 }), "auto");
    expect(screen.getByRole("dialog")).toHaveStyle({ top: "352px" });
  });

  it("auto-places above when the anchor sits near the bottom", () => {
    renderAnchored(rect({ top: 760, left: 300, width: 100, height: 40 }), "auto");
    expect(screen.getByRole("dialog")).toHaveStyle({ top: "748px" });
  });

  it("places the card to the right for placement=right", () => {
    renderAnchored(rect({ top: 300, left: 100, width: 100, height: 40 }), "right");
    expect(screen.getByRole("dialog")).toHaveStyle({ left: "212px" });
  });

  it("places the card to the left for placement=left", () => {
    renderAnchored(rect({ top: 300, left: 700, width: 100, height: 40 }), "left");
    expect(screen.getByRole("dialog")).toHaveStyle({ left: "368px" });
  });

  it("flips bottom->top when the anchor is too low", () => {
    renderAnchored(rect({ top: 760, left: 300, width: 100, height: 40 }), "bottom");
    expect(screen.getByRole("dialog")).toHaveStyle({ top: "748px" });
  });

  it("flips top->bottom when the anchor is at the very top", () => {
    renderAnchored(rect({ top: 0, left: 300, width: 100, height: 40 }), "top");
    expect(screen.getByRole("dialog")).toHaveStyle({ top: "52px" });
  });

  it("flips left->right when there is no room to the left", () => {
    renderAnchored(rect({ top: 300, left: 100, width: 100, height: 40 }), "left");
    expect(screen.getByRole("dialog")).toHaveStyle({ left: "212px" });
  });

  it("flips right->left when there is no room to the right", () => {
    renderAnchored(rect({ top: 300, left: 700, width: 100, height: 40 }), "right");
    expect(screen.getByRole("dialog")).toHaveStyle({ left: "368px" });
  });

  it("falls back to a centered card when the anchored element is absent", async () => {
    const user = userEvent.setup();
    const handlers = { onNext: vi.fn(), onBack: vi.fn(), onEnd: vi.fn() };
    const steps: TourStep[] = [
      { anchor: "missing", title: "Geo", body: "Body", placement: "bottom" },
    ];
    render(<TourOverlay steps={steps} stepIndex={0} {...handlers} />);
    // No matching element -> no anchorRect -> centered, and a plain dimmed backdrop.
    expect(screen.getByRole("dialog")).toHaveStyle({ transform: "translate(-50%, -50%)" });
    // No accessible handle: the backdrop is an aria-hidden click target with no role or label.
    await user.click(document.querySelector(".bg-black\\/60")!);
    expect(handlers.onEnd).toHaveBeenCalledTimes(1);
  });
});
