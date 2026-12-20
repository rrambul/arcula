import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { getDefaultCategories } from "@arcula/shared-utils";
import { renderWithProviders, useMutationStub, useQueryStub } from "../test-utils";

vi.mock("@/api/use-finances", () => ({
  useProfile: vi.fn(),
  useUpdateProfile: vi.fn(),
  useCreateCategory: vi.fn(),
}));

import { useCreateCategory, useProfile, useUpdateProfile } from "@/api/use-finances";
import OnboardingScreen from "../app/onboarding";

const updateProfile = useMutationStub();
const createCategory = useMutationStub();

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useProfile).mockReturnValue(useQueryStub(undefined) as never);
  vi.mocked(useUpdateProfile).mockReturnValue(updateProfile as never);
  vi.mocked(useCreateCategory).mockReturnValue(createCategory as never);
});

describe("OnboardingScreen", () => {
  it("renders step 1 (about you)", () => {
    renderWithProviders(<OnboardingScreen />);
    expect(screen.getByText("About you")).toBeTruthy();
    expect(screen.getByText("Display name")).toBeTruthy();
    expect(screen.getByText("Continue")).toBeTruthy();
    // Currency options are present.
    expect(screen.getByText("BRL")).toBeTruthy();
    expect(screen.getByText("USD")).toBeTruthy();
  });

  it("advances to step 2 (categories) after continue", async () => {
    renderWithProviders(<OnboardingScreen />);
    fireEvent.click(screen.getByText("Continue"));
    expect(updateProfile.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ currency: "BRL" }),
    );
    // Wait for the async save to resolve and the step to advance.
    expect(await screen.findByText("Starter categories")).toBeTruthy();
    // A starter category is listed.
    const firstCategory = getDefaultCategories("en")[0]!;
    expect(screen.getByText(firstCategory.name)).toBeTruthy();
  });

  it("'Add these categories' creates each default category", async () => {
    renderWithProviders(<OnboardingScreen />);
    fireEvent.click(screen.getByText("Continue"));
    await screen.findByText("Starter categories");

    fireEvent.click(screen.getByText("Add these categories"));
    // The loop awaits each create sequentially, so calls land across microtasks.
    await waitFor(() =>
      expect(createCategory.mutateAsync).toHaveBeenCalledTimes(getDefaultCategories("en").length),
    );
    expect(createCategory.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ name: getDefaultCategories("en")[0]!.name }),
    );
  });

  it("reaches step 3 (action buttons) and marks onboarding complete", async () => {
    renderWithProviders(<OnboardingScreen />);
    // Step 1 -> 2
    fireEvent.click(screen.getByText("Continue"));
    await screen.findByText("Starter categories");
    // Step 2 -> 3 via Skip
    fireEvent.click(screen.getByText("Skip"));

    expect(await screen.findByText("You're all set!")).toBeTruthy();
    expect(screen.getByText("Go to dashboard")).toBeTruthy();
    expect(screen.getByText("Add a transaction")).toBeTruthy();
    expect(screen.getByText("Set a budget")).toBeTruthy();
    // Onboarding marked complete on reaching the final step.
    expect(updateProfile.mutate).toHaveBeenCalledWith(
      expect.objectContaining({ onboardedAt: expect.any(String) }),
      expect.anything(),
    );
  });
});
