import { describe, it, expect, vi, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import {
  ALLOWANCE_BREAKDOWN_HREF,
  ALLOWANCE_BREAKDOWN_ID,
  useBreakdownAnchor,
} from "./use-breakdown-anchor";

afterEach(() => {
  window.history.replaceState(null, "", "/");
  document.body.innerHTML = "";
});

describe("useBreakdownAnchor", () => {
  it("points the link at the anchor", () => {
    expect(ALLOWANCE_BREAKDOWN_HREF).toBe(`/#${ALLOWANCE_BREAKDOWN_ID}`);
  });

  it("opens the breakdown and scrolls to it when the URL points at it", () => {
    window.history.replaceState(null, "", ALLOWANCE_BREAKDOWN_HREF);
    const anchor = document.createElement("div");
    anchor.id = ALLOWANCE_BREAKDOWN_ID;
    anchor.scrollIntoView = vi.fn();
    document.body.append(anchor);
    const open = vi.fn();

    renderHook(() => useBreakdownAnchor(true, open));

    expect(open).toHaveBeenCalledWith(true);
    expect(anchor.scrollIntoView).toHaveBeenCalled();
  });

  it("waits for the card's data before opening", () => {
    window.history.replaceState(null, "", ALLOWANCE_BREAKDOWN_HREF);
    const open = vi.fn();
    const { rerender } = renderHook(({ ready }) => useBreakdownAnchor(ready, open), {
      initialProps: { ready: false },
    });
    expect(open).not.toHaveBeenCalled();

    rerender({ ready: true });
    expect(open).toHaveBeenCalledWith(true);
  });

  it("leaves the breakdown alone without the anchor, and opens it on a later hash change", () => {
    const open = vi.fn();
    renderHook(() => useBreakdownAnchor(true, open));
    expect(open).not.toHaveBeenCalled();

    window.history.replaceState(null, "", ALLOWANCE_BREAKDOWN_HREF);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    expect(open).toHaveBeenCalledWith(true);
  });
});
