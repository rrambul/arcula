import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import {
  makeCreditCard,
  renderWithProviders,
  useQueryStub,
  useQueryLoadingStub,
  useQueryErrorStub,
} from "../test-utils";

vi.mock("@/api/use-finances", () => ({ useCreditCards: vi.fn() }));
import { useCreditCards } from "@/api/use-finances";
import CreditCardsScreen from "../app/credit-cards";

const mockCards = vi.mocked(useCreditCards);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("CreditCardsScreen", () => {
  it("renders cards with their limit and cycle days", () => {
    mockCards.mockReturnValue(
      useQueryStub([
        makeCreditCard({ name: "Nubank", brand: "Mastercard", closingDay: 10, dueDay: 17 }),
        makeCreditCard({ name: "Inter", brand: "Visa", closingDay: 5, dueDay: 12 }),
      ]) as never,
    );
    renderWithProviders(<CreditCardsScreen />);
    expect(screen.getByText("Credit cards")).toBeTruthy();
    expect(screen.getByText("Nubank")).toBeTruthy();
    expect(screen.getByText("Inter")).toBeTruthy();
    expect(screen.getByText("Mastercard")).toBeTruthy();
    expect(screen.getByText("Visa")).toBeTruthy();
    expect(screen.getAllByText(/Closes day/).length).toBe(2);
  });

  it("shows the empty state", () => {
    mockCards.mockReturnValue(useQueryStub([]) as never);
    renderWithProviders(<CreditCardsScreen />);
    expect(screen.getByText(/No credit cards yet/)).toBeTruthy();
  });

  it("shows the loading state", () => {
    mockCards.mockReturnValue(useQueryLoadingStub() as never);
    renderWithProviders(<CreditCardsScreen />);
    expect(screen.queryByText(/No credit cards yet/)).toBeNull();
  });

  it("shows the error state", () => {
    mockCards.mockReturnValue(useQueryErrorStub("fail") as never);
    renderWithProviders(<CreditCardsScreen />);
    expect(screen.getByText(/Couldn't load your cards/)).toBeTruthy();
  });
});
