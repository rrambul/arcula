import {
  ForbiddenException,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import type { Request } from "express";

/** What the browser says about who started a request; `none` is the user typing the address. */
const ALLOWED = new Set(["same-origin", "none"]);

/**
 * Refuses a request that another site started. The auth routes read and set
 * the refresh cookie, which the browser attaches on its own; every browser
 * since 2023 marks a request's origin in `Sec-Fetch-Site`, so a page on
 * another site, or on another port of the same LAN address ("same-site"),
 * cannot sign a user in or out, or rotate their session. A request without
 * the header (curl, an old browser) passes: it carries no cookie by itself.
 */
@Injectable()
export class SameOriginGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const site = context.switchToHttp().getRequest<Request>().headers["sec-fetch-site"];
    if (typeof site === "string" && !ALLOWED.has(site)) {
      throw new ForbiddenException("This request must come from the app itself");
    }
    return true;
  }
}
