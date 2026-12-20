import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import { IS_PUBLIC_KEY } from "./public.decorator";
import { IS_ADMIN_ONLY_KEY } from "./admin-only.decorator";
import { AccessTokens } from "./access-tokens";
import { ActiveUsers } from "./active-users";

/**
 * Global guard: every route needs a valid access token unless it is marked
 * `@Public()`. Sets `request.userId` for `@CurrentUserId()`. Routes marked
 * `@AdminOnly()` also need the ADMIN role, read from the database (through a
 * short cache), never from the token, so a role change applies at once.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: AccessTokens,
    private readonly activeUsers: ActiveUsers,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request & { userId?: string }>();
    const token = extractBearer(request.headers.authorization);
    if (!token) {
      throw new UnauthorizedException("Missing authorization token");
    }

    const verified = this.tokens.verify(token);
    if (!verified) {
      throw new UnauthorizedException("Invalid or expired token");
    }
    const { userId, issuedAt } = verified;

    const { role, tokensValidAfter } = await this.activeUsers.accessOf(userId);
    // A token from before a password change, a reset or a session sign-out is refused.
    if (!role || issuedAt < tokensValidAfter) {
      throw new UnauthorizedException("Invalid or expired token");
    }

    if (this.reflector.getAllAndOverride<boolean>(IS_ADMIN_ONLY_KEY, targets) && role !== "ADMIN") {
      throw new ForbiddenException("Only an admin can do this");
    }

    request.userId = userId;
    return true;
  }
}

/** The token of an `Authorization: Bearer <token>` header; the scheme is case-insensitive (RFC 7235). */
function extractBearer(header: string | undefined): string | null {
  const match = header ? /^Bearer +(\S+) *$/i.exec(header) : null;
  return match?.[1] ?? null;
}
