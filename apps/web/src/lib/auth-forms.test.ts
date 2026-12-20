import { describe, it, expect } from "vitest";
import type { FieldErrors } from "react-hook-form";
import {
  authFormError,
  changePasswordErrorKey,
  changePasswordSchema,
  fieldA11y,
  newPasswordSchema,
  resetRequestSchema,
  signInSchema,
  signUpSchema,
  supabaseAuthErrorKey,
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
  it("checks the password like the reset form, and keeps the email", () => {
    const ok = signUpSchema.safeParse({
      email: "a@b.co",
      password: "12345678",
      confirmPassword: "12345678",
    });
    expect(ok.success && ok.data.email).toBe("a@b.co");
    expect(
      issues(
        signUpSchema.safeParse({
          email: "a@b.co",
          password: "12345678",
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

describe("supabaseAuthErrorKey", () => {
  it.each([
    ["invalid_credentials", "errors.invalidCredentials"],
    ["email_not_confirmed", "errors.emailNotConfirmed"],
    ["user_already_exists", "errors.userAlreadyExists"],
    ["email_exists", "errors.userAlreadyExists"],
    ["weak_password", "errors.weakPassword"],
    ["same_password", "errors.samePassword"],
    ["over_email_send_rate_limit", "errors.rateLimited"],
    ["over_request_rate_limit", "errors.rateLimited"],
    ["session_not_found", "errors.sessionMissing"],
    ["email_address_invalid", "errors.invalidEmail"],
  ])("maps the code %s", (code, key) => {
    expect(supabaseAuthErrorKey({ code, message: "English text" })).toBe(key);
  });

  it("maps errors that carry only a name", () => {
    expect(supabaseAuthErrorKey({ name: "AuthSessionMissingError" })).toBe("errors.sessionMissing");
    expect(supabaseAuthErrorKey({ name: "AuthRetryableFetchError" })).toBe("errors.network");
  });

  it("knows a wrong password from an older server by its text", () => {
    expect(supabaseAuthErrorKey({ message: "Invalid login credentials" })).toBe(
      "errors.invalidCredentials",
    );
  });

  it("falls back to the generic message, never Supabase's own", () => {
    expect(supabaseAuthErrorKey({ code: "something_new", message: "Boom" })).toBe("errors.generic");
    expect(supabaseAuthErrorKey({})).toBe("errors.generic");
  });
});

describe("changePasswordErrorKey", () => {
  it("never shows the reset-link text: a missing session means the sign-in expired", () => {
    expect(changePasswordErrorKey({ name: "AuthSessionMissingError" })).toBe(
      "errors.sessionExpired",
    );
    expect(changePasswordErrorKey({ code: "session_not_found" })).toBe("errors.sessionExpired");
    expect(changePasswordErrorKey({ code: "session_expired" })).toBe("errors.sessionExpired");
  });

  it.each([
    ["weak_password", "errors.weakPassword"],
    ["same_password", "errors.samePassword"],
    ["over_request_rate_limit", "errors.rateLimited"],
  ])("keeps the password-change message for %s", (code, key) => {
    expect(changePasswordErrorKey({ code })).toBe(key);
  });

  it("keeps the network message", () => {
    expect(changePasswordErrorKey({ name: "AuthRetryableFetchError" })).toBe("errors.network");
  });

  it("turns messages written for other forms into the generic one", () => {
    expect(changePasswordErrorKey({ code: "email_exists" })).toBe("errors.generic");
    expect(changePasswordErrorKey({ code: "invalid_credentials" })).toBe("errors.generic");
    expect(changePasswordErrorKey({ code: "something_new" })).toBe("errors.generic");
  });
});
