import { describe, expect, it } from "vitest";

import { passwordPairError } from "./password-form";

describe("passwordPairError", () => {
  it("rejects a password under 8 characters before looking at the confirmation", () => {
    expect(passwordPairError("short", "short")).toBe("auth.passwordTooShort");
    expect(passwordPairError("short", "different")).toBe("auth.passwordTooShort");
    expect(passwordPairError("", "")).toBe("auth.passwordTooShort");
  });

  it("rejects a confirmation that differs", () => {
    expect(passwordPairError("longpassword", "longpasswor")).toBe("auth.passwordMismatch");
    expect(passwordPairError("longpassword", "")).toBe("auth.passwordMismatch");
  });

  it("accepts a matching pair of at least 8 characters", () => {
    expect(passwordPairError("12345678", "12345678")).toBeNull();
    expect(passwordPairError("supersecret", "supersecret")).toBeNull();
  });
});
