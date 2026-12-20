import { describe, it, expect, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import {
  WishlistActionsProvider,
  useWishlistActions,
  type WishlistActions,
} from "./wishlist-actions-context";

describe("useWishlistActions", () => {
  it("returns the actions the page provides", () => {
    const actions: WishlistActions = {
      onMarkPurchased: vi.fn(),
      onMarkNotPurchased: vi.fn(),
      onSchedule: vi.fn(),
      onUnschedule: vi.fn(),
      onEdit: vi.fn(),
      onDelete: vi.fn(),
    };
    const wrapper = ({ children }: { children: ReactNode }) => (
      <WishlistActionsProvider value={actions}>{children}</WishlistActionsProvider>
    );

    const { result } = renderHook(() => useWishlistActions(), { wrapper });

    expect(result.current).toBe(actions);
  });

  it("fails loudly outside the provider", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => renderHook(() => useWishlistActions())).toThrow(/WishlistActionsProvider/);
    error.mockRestore();
  });
});
