import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-native", () => ({
  Platform: { OS: "ios", select: (o: { ios?: unknown }) => o.ios },
}));
vi.mock("expo-quick-actions", () => ({ setItems: vi.fn() }));

import { Platform } from "react-native";
import * as QuickActions from "expo-quick-actions";
import { QUICK_ADD_ID, registerQuickActions } from "./quick-actions";

const mock = vi.mocked(QuickActions);

beforeEach(() => {
  vi.clearAllMocks();
  (Platform as { OS: string }).OS = "ios";
});

afterEach(() => {
  (Platform as { OS: string }).OS = "ios";
});

describe("registerQuickActions", () => {
  it("registers an Add transaction action that deep-links to the new-transaction modal", async () => {
    mock.setItems.mockResolvedValue(undefined);
    await registerQuickActions();

    expect(mock.setItems).toHaveBeenCalledTimes(1);
    const items = mock.setItems.mock.calls[0]?.[0] ?? [];
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: QUICK_ADD_ID,
      params: { href: "/new-transaction" },
    });
  });

  it("sets an icon on iOS", async () => {
    mock.setItems.mockResolvedValue(undefined);
    await registerQuickActions();
    const items = mock.setItems.mock.calls[0]?.[0] ?? [];
    expect(items[0]!.icon).toBe("add");
  });

  it("omits the icon on non-iOS platforms", async () => {
    (Platform as { OS: string }).OS = "android";
    mock.setItems.mockResolvedValue(undefined);
    await registerQuickActions();
    const items = mock.setItems.mock.calls[0]?.[0] ?? [];
    expect(items[0]!.icon).toBeUndefined();
  });
});
