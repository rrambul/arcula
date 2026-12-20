import type { Request, Response } from "express";
import {
  REFRESH_COOKIE,
  clearRefreshCookie,
  readRefreshCookie,
  setRefreshCookie,
} from "./refresh-cookie";

describe("refresh cookie", () => {
  const res = () => ({ cookie: jest.fn(), clearCookie: jest.fn() });

  it("sets an httpOnly, strict, root-path cookie that expires with the token", () => {
    const r = res();
    const expires = new Date("2026-04-01T00:00:00Z");
    setRefreshCookie(r as unknown as Response, "tok", expires, true);
    expect(r.cookie).toHaveBeenCalledWith(REFRESH_COOKIE, "tok", {
      httpOnly: true,
      sameSite: "strict",
      secure: true,
      path: "/",
      expires,
    });
  });

  it("clears the cookie with the same options", () => {
    const r = res();
    clearRefreshCookie(r as unknown as Response, false);
    expect(r.clearCookie).toHaveBeenCalledWith(REFRESH_COOKIE, {
      httpOnly: true,
      sameSite: "strict",
      secure: false,
      path: "/",
    });
  });

  it("reads the cookie value", () => {
    const req = { cookies: { [REFRESH_COOKIE]: "tok" } } as unknown as Request;
    expect(readRefreshCookie(req)).toBe("tok");
  });

  it.each([
    ["no cookies object", {}],
    ["no refresh cookie", { cookies: {} }],
    ["an empty value", { cookies: { [REFRESH_COOKIE]: "" } }],
    ["a non-string value", { cookies: { [REFRESH_COOKIE]: ["a", "b"] } }],
  ])("reads undefined for %s", (_label, req) => {
    expect(readRefreshCookie(req as unknown as Request)).toBeUndefined();
  });
});
