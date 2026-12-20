import { describe, expect, it } from "vitest";
import { parseAuthRedirect, pathOf } from "./auth-redirect";

describe("pathOf", () => {
  it("reads the path of a custom-scheme link", () => {
    expect(pathOf("arcula://update-password?code=1")).toBe("update-password");
    expect(pathOf("arcula:///update-password/")).toBe("update-password");
  });

  it("reads the path of an Expo Go link", () => {
    expect(pathOf("exp://192.168.0.10:8081/--/update-password?code=1")).toBe("update-password");
  });

  it("reads the path of an https link", () => {
    expect(pathOf("https://arcula.app/update-password#x")).toBe("update-password");
  });

  it("returns an empty path for a bare scheme", () => {
    expect(pathOf("arcula://")).toBe("");
  });
});

describe("parseAuthRedirect", () => {
  it("ignores empty, missing and unrelated links", () => {
    expect(parseAuthRedirect(null)).toBeNull();
    expect(parseAuthRedirect(undefined)).toBeNull();
    expect(parseAuthRedirect("")).toBeNull();
    expect(parseAuthRedirect("arcula://new-transaction")).toBeNull();
    expect(parseAuthRedirect("arcula://search?q=coffee")).toBeNull();
  });

  it("extracts a PKCE code from a recovery link", () => {
    expect(parseAuthRedirect("arcula://update-password?code=abc-123")).toEqual({
      kind: "code",
      code: "abc-123",
      recovery: true,
    });
  });

  it("flags recovery from the type param even on another path", () => {
    expect(parseAuthRedirect("arcula://?code=x&type=recovery")).toEqual({
      kind: "code",
      code: "x",
      recovery: true,
    });
  });

  it("extracts a code on a non-recovery path without flagging recovery", () => {
    expect(parseAuthRedirect("arcula://?code=x")).toEqual({
      kind: "code",
      code: "x",
      recovery: false,
    });
  });

  it("decodes percent-encoded values", () => {
    const parsed = parseAuthRedirect("arcula://update-password?code=a%2Bb%3Dc");
    expect(parsed).toEqual({ kind: "code", code: "a+b=c", recovery: true });
  });

  it("surfaces an error with its description from the query", () => {
    expect(
      parseAuthRedirect(
        "arcula://update-password?error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired",
      ),
    ).toEqual({
      kind: "error",
      error: "access_denied",
      description: "Email link is invalid or has expired",
    });
  });

  it("surfaces an error carried in the hash fragment", () => {
    expect(
      parseAuthRedirect("arcula://update-password#error=access_denied&error_description=expired"),
    ).toEqual({ kind: "error", error: "access_denied", description: "expired" });
  });

  it("falls back to error_code, then to 'unknown', when only a description is present", () => {
    expect(parseAuthRedirect("arcula://x?error_code=otp_expired")).toEqual({
      kind: "error",
      error: "otp_expired",
      description: null,
    });
    expect(parseAuthRedirect("arcula://x?error_description=boom")).toEqual({
      kind: "error",
      error: "unknown",
      description: "boom",
    });
  });

  it("prefers an error over a code when both are present", () => {
    expect(parseAuthRedirect("arcula://x?code=1&error=bad")?.kind).toBe("error");
  });

  it("tolerates malformed escapes and valueless keys", () => {
    expect(parseAuthRedirect("arcula://x?code=%E0%A4%A&flag")).toEqual({
      kind: "code",
      code: "%E0%A4%A",
      recovery: false,
    });
  });
});
