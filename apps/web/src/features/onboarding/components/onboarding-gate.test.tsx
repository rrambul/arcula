import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { OnboardingGate } from "./onboarding-gate";

const mockReplace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: mockReplace }) }));
vi.mock("@/features/profile", () => ({ useProfile: vi.fn() }));

import { useProfile } from "@/features/profile";
const mockUseProfile = vi.mocked(useProfile);

beforeEach(() => vi.clearAllMocks());

describe("OnboardingGate", () => {
  it("redirects to onboarding when the user has not onboarded", () => {
    mockUseProfile.mockReturnValue({ data: { onboardedAt: null } } as never);
    render(
      <OnboardingGate>
        <div>dashboard</div>
      </OnboardingGate>,
    );
    expect(mockReplace).toHaveBeenCalledWith("/onboarding");
    expect(screen.queryByText("dashboard")).not.toBeInTheDocument();
  });

  it("renders children when the user is onboarded", () => {
    mockUseProfile.mockReturnValue({ data: { onboardedAt: new Date() } } as never);
    render(
      <OnboardingGate>
        <div>dashboard</div>
      </OnboardingGate>,
    );
    expect(screen.getByText("dashboard")).toBeInTheDocument();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("renders children while the profile is still loading", () => {
    mockUseProfile.mockReturnValue({ data: undefined } as never);
    render(
      <OnboardingGate>
        <div>dashboard</div>
      </OnboardingGate>,
    );
    expect(screen.getByText("dashboard")).toBeInTheDocument();
  });
});
