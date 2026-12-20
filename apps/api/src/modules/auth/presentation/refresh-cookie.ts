import type { CookieOptions, Request, Response } from "express";

/** The httpOnly cookie that holds the refresh token. */
export const REFRESH_COOKIE = "arcula_refresh";

function options(secure: boolean): CookieOptions {
  return {
    httpOnly: true,
    // Strict: no other site can make the browser send it, so refresh and logout need no CSRF token.
    sameSite: "strict",
    secure,
    // "/" and not "/api/auth": the web middleware reads it to tell a signed-in visitor from a stranger.
    path: "/",
  };
}

export function setRefreshCookie(
  res: Response,
  token: string,
  expiresAt: Date,
  secure: boolean,
): void {
  res.cookie(REFRESH_COOKIE, token, { ...options(secure), expires: expiresAt });
}

export function clearRefreshCookie(res: Response, secure: boolean): void {
  res.clearCookie(REFRESH_COOKIE, options(secure));
}

export function readRefreshCookie(req: Request): string | undefined {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const value = cookies?.[REFRESH_COOKIE];
  return typeof value === "string" && value !== "" ? value : undefined;
}
