import { describe, it, expect, vi, beforeEach } from "vitest";
import { render as rtlRender, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createQueryWrapper } from "@/test-utils";
import { signOutAndLeave } from "@/lib/sign-out";
import { OnboardingWizard } from "./onboarding-wizard";

vi.mock("@/lib/sign-out", () => ({ signOutAndLeave: vi.fn() }));

const render = (ui: React.ReactElement) => rtlRender(ui, { wrapper: createQueryWrapper() });

const mockReplace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: vi.fn() }),
}));

const { updateProfile, seedCategories } = vi.hoisted(() => ({
  updateProfile: { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false },
  seedCategories: { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false },
}));

vi.mock("@/features/profile", () => ({
  useProfile: vi.fn(() => ({
    data: {
      id: "u1",
      displayName: "Sam",
      currency: "BRL",
      onboardedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  })),
  useUpdateProfile: () => updateProfile,
}));
vi.mock("@/features/categories", () => ({ useSeedCategories: () => seedCategories }));

import { useProfile } from "@/features/profile";
const mockUseProfile = vi.mocked(useProfile);

beforeEach(() => {
  vi.clearAllMocks();
  mockUseProfile.mockReturnValue({
    data: {
      id: "u1",
      displayName: "Sam",
      currency: "BRL",
      onboardedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  } as never);
});

describe("OnboardingWizard", () => {
  it("walks through the steps and completes onboarding", async () => {
    const user = userEvent.setup();
    render(<OnboardingWizard />);

    // Step 1 — profile
    expect(screen.getByText("Welcome to Arcula")).toBeInTheDocument();
    await user.click(screen.getByText("Continue"));
    await waitFor(() =>
      expect(updateProfile.mutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({ currency: "BRL" }),
      ),
    );

    // Step 2 — starter categories
    expect(await screen.findByText("Start with some categories")).toBeInTheDocument();
    await user.click(screen.getByText("Add starter categories"));
    await waitFor(() => expect(seedCategories.mutateAsync).toHaveBeenCalled());

    // Step 3 — finish
    expect(await screen.findByText("You're all set")).toBeInTheDocument();
    await user.click(screen.getByText("Go to dashboard"));
    await waitFor(() =>
      expect(updateProfile.mutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({ onboardedAt: expect.any(Date) }),
      ),
    );
    expect(mockReplace).toHaveBeenCalledWith("/");
  });

  it("moves on with the suggested categories without seeding them here", async () => {
    const user = userEvent.setup();
    render(<OnboardingWizard />);
    await user.click(screen.getByText("Continue"));
    await user.click(await screen.findByText("Use the suggested ones"));
    expect(await screen.findByText("You're all set")).toBeInTheDocument();
    expect(seedCategories.mutateAsync).not.toHaveBeenCalled();
  });

  it("redirects users who have already onboarded", () => {
    mockUseProfile.mockReturnValue({
      data: {
        id: "u1",
        displayName: "Sam",
        currency: "BRL",
        onboardedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    } as never);
    render(<OnboardingWizard />);
    expect(mockReplace).toHaveBeenCalledWith("/");
  });

  it("finishes onboarding straight into the new-transaction form", async () => {
    const user = userEvent.setup();
    render(<OnboardingWizard />);
    await user.click(screen.getByText("Continue"));
    await user.click(await screen.findByText("Use the suggested ones"));
    await user.click(await screen.findByText("Add my first transaction"));
    await waitFor(() =>
      expect(updateProfile.mutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({ onboardedAt: expect.any(Date) }),
      ),
    );
    expect(mockReplace).toHaveBeenCalledWith("/transactions?new=1");
  });

  it("finishes onboarding into the budgets page", async () => {
    const user = userEvent.setup();
    render(<OnboardingWizard />);
    await user.click(screen.getByText("Continue"));
    await user.click(await screen.findByText("Use the suggested ones"));
    await user.click(await screen.findByText("Set up a budget"));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/budget-groups"));
  });

  // A failed save is caught (no unhandled rejection), the global mutation
  // handler shows the error, and the user stays on the step to retry.
  it("stays on the profile step when saving the profile fails", async () => {
    const user = userEvent.setup();
    updateProfile.mutateAsync.mockRejectedValueOnce(new Error("boom"));
    render(<OnboardingWizard />);
    await user.click(screen.getByText("Continue"));
    await waitFor(() => expect(updateProfile.mutateAsync).toHaveBeenCalled());
    expect(screen.getByText("Welcome to Arcula")).toBeInTheDocument();
    expect(screen.queryByText("Start with some categories")).not.toBeInTheDocument();
  });

  it("stays on the categories step when adding them fails", async () => {
    const user = userEvent.setup();
    seedCategories.mutateAsync.mockRejectedValueOnce(new Error("boom"));
    render(<OnboardingWizard />);
    await user.click(screen.getByText("Continue"));
    await user.click(await screen.findByText("Add starter categories"));
    await waitFor(() => expect(seedCategories.mutateAsync).toHaveBeenCalled());
    // The button is usable again for a retry.
    await waitFor(() =>
      expect(screen.getByText("Add starter categories").closest("button")).not.toBeDisabled(),
    );
    expect(screen.queryByText("You're all set")).not.toBeInTheDocument();
  });

  it("does not leave onboarding when marking it finished fails", async () => {
    const user = userEvent.setup();
    render(<OnboardingWizard />);
    await user.click(screen.getByText("Continue"));
    await user.click(await screen.findByText("Use the suggested ones"));
    updateProfile.mutateAsync.mockRejectedValueOnce(new Error("boom"));
    await user.click(await screen.findByText("Go to dashboard"));
    await waitFor(() => expect(updateProfile.mutateAsync).toHaveBeenCalledTimes(2));
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("finishes onboarding into the income form, the first thing the dashboard needs", async () => {
    const user = userEvent.setup();
    render(<OnboardingWizard />);
    await user.click(screen.getByText("Continue"));
    await user.click(await screen.findByText("Use the suggested ones"));
    await user.click(await screen.findByText("Add this month's income"));
    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith("/transactions?new=1&type=income"),
    );
  });

  it("shows the empty-name error in the app's words, not Zod's", async () => {
    const user = userEvent.setup();
    mockUseProfile.mockReturnValue({
      data: { displayName: "", currency: "BRL", onboardedAt: null },
    } as never);
    render(<OnboardingWizard />);
    await user.click(screen.getByText("Continue"));
    const error = await screen.findByText("Tell us what to call you");
    expect(screen.getByLabelText("Your name")).toHaveAttribute("aria-describedby", error.id);
    expect(screen.queryByText(/String must contain/)).not.toBeInTheDocument();
    expect(updateProfile.mutateAsync).not.toHaveBeenCalled();
  });

  it("goes back a step", async () => {
    const user = userEvent.setup();
    render(<OnboardingWizard />);
    expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
    await user.click(screen.getByText("Continue"));
    expect(await screen.findByText("Start with some categories")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByText("Welcome to Arcula")).toBeInTheDocument();
  });

  it("moves focus to the new step's title and reports progress", async () => {
    const user = userEvent.setup();
    render(<OnboardingWizard />);
    const progress = screen.getByRole("progressbar");
    expect(progress).toHaveAttribute("aria-valuenow", "1");
    await user.click(screen.getByText("Continue"));
    const title = await screen.findByRole("heading", { name: "Start with some categories" });
    await waitFor(() => expect(title).toHaveFocus());
    expect(progress).toHaveAttribute("aria-valuenow", "2");
    expect(progress).toHaveAttribute("aria-valuetext", "Step 2 of 3");
  });

  it("lets a user signed in with the wrong account sign out", async () => {
    const user = userEvent.setup();
    render(<OnboardingWizard />);
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(signOutAndLeave).toHaveBeenCalled();
  });

  it("lists the starter expenses and income apart", async () => {
    const user = userEvent.setup();
    render(<OnboardingWizard />);
    await user.click(screen.getByText("Continue"));
    expect(await screen.findByRole("list", { name: "Expenses" })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Income" })).toBeInTheDocument();
  });
});
