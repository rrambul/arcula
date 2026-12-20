import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { router } from "expo-router";
import { ScreenHeader } from "./screen-header";
import { renderWithProviders } from "../test-utils";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("ScreenHeader", () => {
  it("renders the title and navigates back", () => {
    renderWithProviders(<ScreenHeader title="Budgets" />);
    expect(screen.getByText("Budgets")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Go back"));
    expect(router.back).toHaveBeenCalled();
  });
});
