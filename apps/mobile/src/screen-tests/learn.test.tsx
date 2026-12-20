import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "../test-utils";
import LearnScreen from "../app/learn";

describe("LearnScreen", () => {
  it("renders the header and section headers", () => {
    renderWithProviders(<LearnScreen />);
    expect(screen.getByText("Learn")).toBeTruthy();
    expect(screen.getByText("Overview")).toBeTruthy();
    expect(screen.getByText("Money")).toBeTruthy();
    expect(screen.getByText("Plan")).toBeTruthy();
    expect(screen.getByText("Setup")).toBeTruthy();
  });

  it("renders known guide titles and purposes", () => {
    renderWithProviders(<LearnScreen />);
    expect(screen.getByText("Transactions")).toBeTruthy();
    expect(screen.getByText("Budgets")).toBeTruthy();
    expect(screen.getByText(/Your monthly ledger of income and expenses/)).toBeTruthy();
  });

  it("shows the completion line", () => {
    renderWithProviders(<LearnScreen />);
    expect(screen.getByText(/of \d+ guides explored/)).toBeTruthy();
  });
});
