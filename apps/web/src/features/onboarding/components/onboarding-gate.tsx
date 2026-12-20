"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useProfile } from "@/features/profile";

/**
 * Redirects first-run users (profile without `onboardedAt`) to the onboarding
 * wizard. Renders children once the user is known to be onboarded.
 */
export function OnboardingGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { data: profile } = useProfile();
  const needsOnboarding = !!profile && !profile.onboardedAt;

  useEffect(() => {
    if (needsOnboarding) router.replace("/onboarding");
  }, [needsOnboarding, router]);

  if (needsOnboarding) return null;
  return <>{children}</>;
}
