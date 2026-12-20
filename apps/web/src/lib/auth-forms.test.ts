import { describe, it, expect } from "vitest";
import type { FieldErrors } from "react-hook-form";
import { ApiError } from "./api-error";
import {
  authErrorKey,
  authFormError,
  changePasswordSchema,
  fieldA11y,
  newAccountSchema,
  newPasswordSchema,
  resetRequestSchema,
  signInSchema,
  signUpSchema,
  translatedFieldError,
} from "./auth-forms";

const issues = (result: {
  success: boolean;
  error?: { issues: { message: string; path: (string | number)[] }[] };
}) => (result.success ? [] : result.error!.issues.map((i) => [i.path.join("."), i.message]));

describe("newPasswordSchema", () => {
  it("accepts a long enough password typed twice", () => {
    expect(
      newPasswordSchema.safeParse({ password: "12345678", confirmPassword: "12345678" }).success,
    ).toBe(true);
  });

  it("reports both a short password and a mismatch", () => {
    expect(
      issues(newPasswordSchema.safeParse({ password: "123", confirmPassword: "456" })),
    ).toEqual([
      ["password", "passwordMinLength"],
      ["confirmPassword", "passwordsDoNotMatch"],
    ]);
  });

  it("reports a mismatch on the confirmation", () => {
    expect(
      issues(newPasswordSchema.safeParse({ password: "12345678", confirmPassword: "12345679" })),
    ).toEqual([["confirmPassword", "passwordsDoNotMatch"]]);
  });
});

describe("signUpSchema", () => {
  const valid = {
    displayName: "  Sam  ",
    email: "a@b.co",
    password: "12345678",
    confirmPassword: "12345678",
  };

  it("checks the password like the reset form, and keeps the trimmed name and email", () => {
    const ok = signUpSchema.safeParse(valid);
    expect(ok.success && ok.data).toMatchObject({ displayName: "Sam", email: "a@b.co" });
    expect(issues(signUpSchema.safeParse({ ...valid, confirmPassword: "x2345678" }))).toEqual([
      ["confirmPassword", "passwordsDoNotMatch"],
    ]);
  });

  it("asks for a name of at most 100 characters", () => {
    expect(issues(signUpSchema.safeParse({ ...valid, displayName: "   " }))).toEqual([
      ["displayName", "displayNameRequired"],
    ]);
    expect(issues(signUpSchema.safeParse({ ...valid, displayName: "x".repeat(101) }))).toEqual([
      ["displayName", "displayNameTooLong"],
    ]);
  });
});

describe("newAccountSchema", () => {
  const valid = {
    displayName: "Ana",
    email: "a@b.co",
    password: "12345678",
    confirmPassword: "12345678",
  };

  it("asks the setup form for the one-time code", () => {
    const setup = newAccountSchema(true);
    expect(issues(setup.safeParse(valid))).toEqual([["setupCode", "setupCodeRequired"]]);
    expect(issues(setup.safeParse({ ...valid, setupCode: "   " }))).toEqual([
      ["setupCode", "setupCodeRequired"],
    ]);
    expect(setup.safeParse({ ...valid, setupCode: "ABCD-EFGH-JKMN" }).success).toBe(true);
  });

  it("needs no code on sign-up", () => {
    expect(newAccountSchema(false).safeParse(valid).success).toBe(true);
    expect(signUpSchema.safeParse(valid).success).toBe(true);
  });

  it("still checks the password on setup", () => {
    expect(
      issues(
        newAccountSchema(true).safeParse({
          ...valid,
          setupCode: "ABCD-EFGH-JKMN",
          confirmPassword: "x2345678",
        }),
      ),
    ).toEqual([["confirmPassword", "passwordsDoNotMatch"]]);
  });
});

describe("changePasswordSchema", () => {
  it("checks the new password like the other forms", () => {
    expect(
      issues(
        changePasswordSchema.safeParse({
          currentPassword: "x",
          newPassword: "short",
          confirmPassword: "short",
        }),
      ),
    ).toEqual([["newPassword", "passwordMinLength"]]); // "short" === "short": no mismatch
    expect(
      issues(
        changePasswordSchema.safeParse({
          currentPassword: "x",
          newPassword: "12345678",
          confirmPassword: "nope-nope",
        }),
      ),
    ).toEqual([["confirmPassword", "passwordsDoNotMatch"]]);
  });

  it("asks for the current password instead of sending a blank one", () => {
    expect(
      issues(
        changePasswordSchema.safeParse({
          currentPassword: "",
          newPassword: "12345678",
          confirmPassword: "12345678",
        }),
      ),
    ).toEqual([["currentPassword", "currentPasswordRequired"]]);
  });
});

describe("authFormError", () => {
  const t = (key: string) => `t:${key}`;
  type Values = { password: string; confirmPassword: string };

  it("prefers the server's message, untranslated", () => {
    const errors = {
      root: { type: "server", message: "Invalid login credentials" },
      password: { type: "too_small", message: "passwordMinLength" },
    } as FieldErrors<Values>;
    expect(authFormError(errors, ["password", "confirmPassword"], t)).toBe(
      "Invalid login credentials",
    );
  });

  it("translates the first failing field in the given order", () => {
    const errors = {
      confirmPassword: { type: "custom", message: "passwordsDoNotMatch" },
    } as FieldErrors<Values>;
    expect(authFormError(errors, ["password", "confirmPassword"], t)).toBe("t:passwordsDoNotMatch");
  });

  it("is null without errors", () => {
    expect(authFormError({}, ["password"], t)).toBeNull();
  });
});

describe("signInSchema and resetRequestSchema", () => {
  it("ask for an email in the app's words, not the browser's", () => {
    // The form shows the first issue of each field: "required" before "invalid".
    expect(issues(signInSchema.safeParse({ email: "", password: "" }))).toEqual([
      ["email", "emailRequired"],
      ["email", "invalidEmail"],
      ["password", "passwordRequired"],
    ]);
    expect(issues(resetRequestSchema.safeParse({ email: "not-an-email" }))).toEqual([
      ["email", "invalidEmail"],
    ]);
  });

  it("trims the email", () => {
    const ok = resetRequestSchema.safeParse({ email: "  a@b.co " });
    expect(ok.success && ok.data.email).toBe("a@b.co");
  });
});

describe("fieldA11y", () => {
  it("points a field with its own error at the message under it", () => {
    expect(fieldA11y("email", { type: "custom", message: "invalidEmail" })).toEqual({
      "aria-invalid": true,
      "aria-describedby": "email-error",
    });
  });

  it("marks a field invalid for a form-level error without describing it", () => {
    expect(fieldA11y("password", undefined, true)).toEqual({
      "aria-invalid": true,
      "aria-describedby": undefined,
    });
  });

  it("leaves a valid field alone", () => {
    expect(fieldA11y("email", undefined)).toEqual({
      "aria-invalid": undefined,
      "aria-describedby": undefined,
    });
  });
});

describe("translatedFieldError", () => {
  it("translates the message key, and is undefined without an error", () => {
    const t = (key: string) => `t:${key}`;
    expect(translatedFieldError({ type: "custom", message: "invalidEmail" }, t)).toEqual({
      message: "t:invalidEmail",
    });
    expect(translatedFieldError(undefined, t)).toBeUndefined();
  });
});

describe("authErrorKey", () => {
  const refused = (status: number, message = "English text") => new ApiError(message, status, null);

  it.each([
    ["login", 401, "errors.invalidCredentials"],
    ["login", 403, "errors.accountDisabled"],
    ["signup", 400, "errors.inviteInvalid"],
    ["signup", 403, "errors.inviteRequired"],
    ["signup", 409, "errors.userAlreadyExists"],
    ["setup", 403, "errors.setupCodeWrong"],
    ["setup", 409, "errors.alreadySetUp"],
    ["resetConfirm", 400, "errors.resetLinkInvalid"],
    ["changePassword", 401, "errors.sessionExpired"],
    ["changePassword", 403, "errors.currentPasswordWrong"],
  ] as const)("reads %s's %i as %s", (form, status, key) => {
    expect(authErrorKey(refused(status), form)).toBe(key);
  });

  it("reads a status the way each form means it", () => {
    // The same 409 is a taken email on sign-up and a finished setup on /setup.
    expect(authErrorKey(refused(409), "signup")).toBe("errors.userAlreadyExists");
    expect(authErrorKey(refused(409), "setup")).toBe("errors.alreadySetUp");
    // A 401 while changing the password is an expired sign-in, never "wrong password".
    expect(authErrorKey(refused(401), "changePassword")).toBe("errors.sessionExpired");
  });

  it("knows an invite for another email by the API's message", () => {
    expect(
      authErrorKey(refused(400, "This invite is for a different email address"), "signup"),
    ).toBe("errors.inviteEmailMismatch");
    // Only sign-up has invites.
    expect(authErrorKey(refused(400, "different email"), "resetConfirm")).toBe(
      "errors.resetLinkInvalid",
    );
  });

  it("says a rate limit on every form", () => {
    for (const form of ["login", "signup", "resetRequest", "changePassword"] as const) {
      expect(authErrorKey(refused(429), form)).toBe("errors.rateLimited");
    }
  });

  it("calls anything that never got an answer a network error", () => {
    expect(authErrorKey(new TypeError("Failed to fetch"), "login")).toBe("errors.network");
    expect(authErrorKey("boom", "signup")).toBe("errors.network");
  });

  it("falls back to the generic message, never the API's own", () => {
    expect(authErrorKey(refused(500, "Internal server error"), "login")).toBe("errors.generic");
    expect(authErrorKey(refused(400), "resetRequest")).toBe("errors.generic");
    expect(authErrorKey(refused(401), "signup")).toBe("errors.generic");
  });
});
