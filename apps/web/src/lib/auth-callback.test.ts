import { describe, it, expect } from "vitest";
import { callbackFailurePath, safeNextPath } from "./auth-callback";

const params = (query: string) => new URLSearchParams(query);

describe("callbackFailurePath", () => {
  it("sends a failed reset link to the reset form's expired-link notice", () => {
    expect(callbackFailurePath(params("next=/update-password"))).toBe(
      "/forgot-password?error=invalid_link",
    );
    expect(callbackFailurePath(params("code=abc&type=recovery"))).toBe(
      "/forgot-password?error=invalid_link",
    );
  });

  it("sends a failed sign-up confirmation to sign-in, not to the reset notice", () => {
    expect(callbackFailurePath(params("code=abc"))).toBe("/login?error=confirmation_failed");
    expect(callbackFailurePath(params("error=access_denied&error_code=otp_expired"))).toBe(
      "/login?error=confirmation_failed",
    );
  });

  it("does not read an external next as the reset flow", () => {
    expect(callbackFailurePath(params("next=//evil.com/update-password"))).toBe(
      "/login?error=confirmation_failed",
    );
  });
});

describe("safeNextPath", () => {
  it("keeps internal paths and drops the rest", () => {
    expect(safeNextPath("/update-password")).toBe("/update-password");
    expect(safeNextPath(null)).toBe("/");
    expect(safeNextPath("https://evil.com")).toBe("/");
    expect(safeNextPath("//evil.com")).toBe("/");
  });
});
