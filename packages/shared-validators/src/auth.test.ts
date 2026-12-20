import { describe, it, expect } from "vitest";
import {
  PASSWORD_MAX_LENGTH,
  changePasswordSchema,
  confirmPasswordResetSchema,
  createInviteSchema,
  loginSchema,
  updateInstanceSettingsSchema,
  updateManagedUserSchema,
  requestPasswordResetSchema,
  setupSchema,
  signupSchema,
} from "./auth";

describe("auth schemas", () => {
  it("lowercases and trims the email", () => {
    const parsed = loginSchema.parse({ email: "  Sam@Example.COM ", password: "x" });
    expect(parsed.email).toBe("sam@example.com");
  });

  it("rejects a malformed email", () => {
    expect(loginSchema.safeParse({ email: "nope", password: "x" }).success).toBe(false);
  });

  it("accepts any non-empty password on login, up to the maximum", () => {
    expect(loginSchema.safeParse({ email: "a@b.co", password: "1" }).success).toBe(true);
    expect(loginSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
    expect(
      loginSchema.safeParse({ email: "a@b.co", password: "x".repeat(PASSWORD_MAX_LENGTH + 1) })
        .success,
    ).toBe(false);
  });

  it("needs 8 characters for a new password", () => {
    const base = { email: "a@b.co", displayName: "Sam", setupCode: "ABCD-EFGH-JKLM" };
    expect(setupSchema.safeParse({ ...base, password: "1234567" }).success).toBe(false);
    expect(setupSchema.safeParse({ ...base, password: "12345678" }).success).toBe(true);
  });

  it("needs a display name on setup and sign-up", () => {
    expect(
      setupSchema.safeParse({
        email: "a@b.co",
        password: "12345678",
        displayName: "  ",
        setupCode: "X",
      }).success,
    ).toBe(false);
    expect(
      signupSchema.safeParse({ email: "a@b.co", password: "12345678", displayName: "" }).success,
    ).toBe(false);
  });

  it("needs the setup code on setup", () => {
    expect(
      setupSchema.safeParse({ email: "a@b.co", password: "12345678", displayName: "Sam" }).success,
    ).toBe(false);
  });

  it("takes an optional invite token on sign-up", () => {
    const base = { email: "a@b.co", password: "12345678", displayName: "Sam" };
    expect(signupSchema.parse(base).inviteToken).toBeUndefined();
    expect(signupSchema.parse({ ...base, inviteToken: "abc" }).inviteToken).toBe("abc");
  });

  it("checks the new password on change and on reset", () => {
    expect(
      changePasswordSchema.safeParse({ currentPassword: "old", newPassword: "short" }).success,
    ).toBe(false);
    expect(
      changePasswordSchema.safeParse({ currentPassword: "old", newPassword: "long enough" })
        .success,
    ).toBe(true);
    expect(
      confirmPasswordResetSchema.safeParse({ token: "", password: "long enough" }).success,
    ).toBe(false);
    expect(requestPasswordResetSchema.safeParse({ email: "a@b.co" }).success).toBe(true);
  });

  it("needs a role or a disabled flag on a user change", () => {
    expect(updateManagedUserSchema.safeParse({}).success).toBe(false);
    expect(updateManagedUserSchema.safeParse({ role: "ADMIN" }).success).toBe(true);
    expect(updateManagedUserSchema.safeParse({ disabled: true }).success).toBe(true);
    expect(updateManagedUserSchema.safeParse({ role: "OWNER" }).success).toBe(false);
  });

  it("makes member invites by default, optionally locked to an email", () => {
    expect(createInviteSchema.parse({})).toEqual({ role: "MEMBER" });
    expect(createInviteSchema.parse({ email: " Bia@Home.TEST ", role: "ADMIN" })).toEqual({
      email: "bia@home.test",
      role: "ADMIN",
    });
  });

  it("accepts only the two sign-up modes", () => {
    expect(updateInstanceSettingsSchema.safeParse({ signupMode: "OPEN" }).success).toBe(true);
    expect(updateInstanceSettingsSchema.safeParse({ signupMode: "ANYONE" }).success).toBe(false);
  });
});
