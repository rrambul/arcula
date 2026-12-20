import { describe, it, expect, vi, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { useScrollToHash } from "./use-scroll-to-hash";

describe("useScrollToHash", () => {
  afterEach(() => {
    window.location.hash = "";
    document.body.innerHTML = "";
  });

  it("scrolls to the hash's element once the page is ready, and only once", () => {
    const target = document.createElement("div");
    target.id = "budget-1";
    target.scrollIntoView = vi.fn();
    document.body.appendChild(target);
    window.location.hash = "#budget-1";

    const { rerender } = renderHook(({ ready }) => useScrollToHash(ready), {
      initialProps: { ready: false },
    });
    expect(target.scrollIntoView).not.toHaveBeenCalled();

    rerender({ ready: true });
    rerender({ ready: true });
    expect(target.scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it("does nothing without a hash", () => {
    expect(() => renderHook(() => useScrollToHash(true))).not.toThrow();
  });
});
