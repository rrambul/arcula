import type { Request, Response } from "express";
import type { AuthConfig } from "../../../../infrastructure/auth/auth-config";
import { REFRESH_COOKIE } from "../refresh-cookie";
import { GUARDS_METADATA } from "@nestjs/common/constants";
import { SameOriginGuard } from "../../../../infrastructure/auth/same-origin.guard";
import { AuthController } from "./auth.controller";
import {
  RefreshRaceException,
  SessionEndedException,
} from "../../application/commands/refresh-session.use-case";

describe("AuthController", () => {
  const issued = {
    session: { accessToken: "access", expiresIn: 900, user: { id: "user-1" } },
    refreshToken: "refresh",
    refreshExpiresAt: new Date("2026-04-01T00:00:00Z"),
  };
  const cookieOptions = { httpOnly: true, sameSite: "strict", secure: false, path: "/" };

  let useCases: Record<string, { execute: jest.Mock }>;
  let controller: AuthController;
  let res: { cookie: jest.Mock; clearCookie: jest.Mock };

  const request = (overrides: { cookie?: string; userAgent?: unknown } = {}) =>
    ({
      headers: overrides.userAgent === undefined ? {} : { "user-agent": overrides.userAgent },
      cookies: overrides.cookie === undefined ? {} : { [REFRESH_COOKIE]: overrides.cookie },
    }) as unknown as Request;
  const response = () => res as unknown as Response;

  beforeEach(() => {
    const names = [
      "getStatus",
      "getMe",
      "listSessions",
      "setup",
      "signup",
      "login",
      "refreshSession",
      "logout",
      "changePassword",
      "requestReset",
      "confirmReset",
      "revokeSession",
      "revokeOtherSessions",
    ];
    useCases = Object.fromEntries(
      names.map((name) => [name, { execute: jest.fn().mockResolvedValue(undefined) }]),
    );
    for (const name of ["setup", "signup", "login", "refreshSession"]) {
      useCases[name]!.execute.mockResolvedValue(issued);
    }
    res = { cookie: jest.fn(), clearCookie: jest.fn() };
    const u = useCases as any;
    controller = new AuthController(
      { secureCookies: false } as unknown as AuthConfig,
      u.getStatus,
      u.getMe,
      u.listSessions,
      u.setup,
      u.signup,
      u.login,
      u.refreshSession,
      u.logout,
      u.changePassword,
      u.requestReset,
      u.confirmReset,
      u.revokeSession,
      u.revokeOtherSessions,
    );
  });

  const expectCookieSet = () =>
    expect(res.cookie).toHaveBeenCalledWith(REFRESH_COOKIE, "refresh", {
      ...cookieOptions,
      expires: issued.refreshExpiresAt,
    });

  it("refuses requests other sites start, on every auth route", () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, AuthController)).toEqual([SameOriginGuard]);
  });

  it("returns the auth status", async () => {
    useCases.getStatus!.execute.mockResolvedValue({ needsSetup: true });
    await expect(controller.status()).resolves.toEqual({ needsSetup: true });
  });

  it("creates the admin, sets the refresh cookie and returns the session", async () => {
    const body = {
      setupCode: "ABCD-EFGH-JKMN",
      email: "a@example.com",
      password: "secret-password",
      displayName: "A",
    };
    await expect(
      controller.createAdmin(body, request({ userAgent: "Firefox" }), response()),
    ).resolves.toBe(issued.session);
    expect(useCases.setup!.execute).toHaveBeenCalledWith(body, "Firefox");
    expectCookieSet();
  });

  it("signs up with the user agent, or null without one", async () => {
    const body = { email: "a@example.com", password: "secret-password", displayName: "A" };
    await expect(controller.createAccount(body, request(), response())).resolves.toBe(
      issued.session,
    );
    expect(useCases.signup!.execute).toHaveBeenCalledWith(body, null);
    expectCookieSet();
  });

  it("passes null for an empty or non-string user agent", async () => {
    const body = { email: "a@example.com", password: "secret-password" };
    await controller.signIn(body, request({ userAgent: "" }), response());
    await controller.signIn(body, request({ userAgent: ["a", "b"] }), response());
    expect(useCases.login!.execute).toHaveBeenNthCalledWith(1, body, null);
    expect(useCases.login!.execute).toHaveBeenNthCalledWith(2, body, null);
  });

  it("signs in and sets the refresh cookie", async () => {
    const body = { email: "a@example.com", password: "secret-password" };
    await expect(
      controller.signIn(body, request({ userAgent: "Safari" }), response()),
    ).resolves.toBe(issued.session);
    expect(useCases.login!.execute).toHaveBeenCalledWith(body, "Safari");
    expectCookieSet();
  });

  it("refreshes with the cookie and sets the new one", async () => {
    await expect(
      controller.refresh(request({ cookie: "old", userAgent: "Firefox" }), response()),
    ).resolves.toBe(issued.session);
    expect(useCases.refreshSession!.execute).toHaveBeenCalledWith("old", "Firefox");
    expectCookieSet();
    expect(res.clearCookie).not.toHaveBeenCalled();
  });

  it("clears the cookie and rethrows when the session has ended", async () => {
    const error = new SessionEndedException();
    useCases.refreshSession!.execute.mockRejectedValue(error);
    await expect(controller.refresh(request(), response())).rejects.toBe(error);
    expect(useCases.refreshSession!.execute).toHaveBeenCalledWith(undefined, null);
    expect(res.clearCookie).toHaveBeenCalledWith(REFRESH_COOKIE, cookieOptions);
    expect(res.cookie).not.toHaveBeenCalled();
  });

  it("keeps the cookie when the refresh fails for a server reason", async () => {
    // A busy database: the old token is still valid, so the browser retries with it.
    const error = new Error("Transaction already closed");
    useCases.refreshSession!.execute.mockRejectedValue(error);
    await expect(controller.refresh(request(), response())).rejects.toBe(error);
    expect(res.clearCookie).not.toHaveBeenCalled();
    expect(res.cookie).not.toHaveBeenCalled();
  });

  it("keeps the cookie when the refresh lost a race to another request", async () => {
    const error = new RefreshRaceException();
    useCases.refreshSession!.execute.mockRejectedValue(error);
    await expect(controller.refresh(request(), response())).rejects.toBe(error);
    expect(res.clearCookie).not.toHaveBeenCalled();
  });

  it("logs out and clears the cookie", async () => {
    await controller.signOut(request({ cookie: "tok" }), response());
    expect(useCases.logout!.execute).toHaveBeenCalledWith("tok");
    expect(res.clearCookie).toHaveBeenCalledWith(REFRESH_COOKIE, cookieOptions);
  });

  it("returns the current user", async () => {
    useCases.getMe!.execute.mockResolvedValue({ id: "user-1" });
    await expect(controller.me("user-1")).resolves.toEqual({ id: "user-1" });
    expect(useCases.getMe!.execute).toHaveBeenCalledWith("user-1");
  });

  it("changes the password with the current cookie", async () => {
    const body = { currentPassword: "old-password", newPassword: "new-password" };
    await controller.updatePassword("user-1", body, request({ cookie: "tok" }));
    expect(useCases.changePassword!.execute).toHaveBeenCalledWith("user-1", body, "tok");
  });

  it.each([
    ["en", "en"],
    ["en-US", "en"],
    [undefined, "pt-BR"],
    ["fr", "pt-BR"],
  ])("requests a reset with locale %p as %p", async (locale, expected) => {
    controller.requestPasswordReset({ email: "a@example.com" }, locale);
    expect(useCases.requestReset!.execute).toHaveBeenCalledWith("a@example.com", expected);
  });

  it("confirms a reset", async () => {
    const body = { token: "t", password: "new-password" };
    await controller.confirmPasswordReset(body);
    expect(useCases.confirmReset!.execute).toHaveBeenCalledWith(body);
  });

  it("lists sessions with the current cookie", async () => {
    useCases.listSessions!.execute.mockResolvedValue([]);
    await expect(controller.sessions("user-1", request({ cookie: "tok" }))).resolves.toEqual([]);
    expect(useCases.listSessions!.execute).toHaveBeenCalledWith("user-1", "tok");
  });

  it("ends every other session, keeping the one of the current cookie", async () => {
    await controller.endOtherSessions("user-1", request({ cookie: "tok" }));
    expect(useCases.revokeOtherSessions!.execute).toHaveBeenCalledWith("user-1", "tok");
  });

  it("ends a session", async () => {
    await controller.endSession("user-1", "fam-1");
    expect(useCases.revokeSession!.execute).toHaveBeenCalledWith("user-1", "fam-1");
  });
});
