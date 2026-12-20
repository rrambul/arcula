import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";

import { renderWithProviders } from "../test-utils";
import { CHANGELOG } from "../lib/changelog-data";
import ChangelogScreen from "../app/changelog";

describe("ChangelogScreen", () => {
  it("renders the header and the latest version string", () => {
    renderWithProviders(<ChangelogScreen />);
    expect(screen.getByText("What's new")).toBeTruthy();
    expect(screen.getByText(CHANGELOG[0]!.version)).toBeTruthy();
  });

  it("renders the latest entry's English item text", () => {
    renderWithProviders(<ChangelogScreen />);
    const latestItem = CHANGELOG[0]!.items[0]!;
    expect(screen.getByText(latestItem.en)).toBeTruthy();
  });

  it("shows a type tag for the latest item", () => {
    renderWithProviders(<ChangelogScreen />);
    const expected = { added: "Added", improved: "Improved", fixed: "Fixed" }[
      CHANGELOG[0]!.items[0]!.type
    ];
    expect(screen.getAllByText(expected).length).toBeGreaterThan(0);
  });
});
