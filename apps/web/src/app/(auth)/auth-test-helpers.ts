import type { AuthStatus } from "@arcula/shared-types";
import { ApiError } from "@/lib/api-error";

/** What GET /api/auth/setup answers on an install that is set up, with open sign-up and email. */
export function makeAuthStatus(overrides: Partial<AuthStatus> = {}): AuthStatus {
  return { needsSetup: false, signupOpen: true, emailEnabled: true, ...overrides };
}

/** A refusal from the API, with its English message (which the forms never show). */
export function apiError(statusCode: number, message = "English text from the API"): ApiError {
  return new ApiError(message, statusCode, null);
}
