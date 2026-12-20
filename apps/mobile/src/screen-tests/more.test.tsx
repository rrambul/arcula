import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { renderWithProviders } from "../test-utils";

import { router } from "expo-router";
import MoreScreen from "../app/(app)/more";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("MoreScreen", () => {
  it("lists the overflow destinations", () => {
    renderWithProviders(<MoreScreen />);
    expect(screen.getByText("Budgets")).toBeTruthy();
    expect(screen.getByText("Credit cards")).toBeTruthy();
    expect(screen.getByText("Settings")).toBeTruthy();
  });

  it("navigates when a row is tapped", () => {
    renderWithProviders(<MoreScreen />);
    fireEvent.click(screen.getByText("Credit cards"));
    expect(router.push).toHaveBeenCalledWith("/credit-cards");
  });
});
