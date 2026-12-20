import { Injectable } from "@nestjs/common";
import type { UserRole } from "@arcula/database";
import { PrismaService } from "../prisma/prisma.service";
import { BoundedTtlMap } from "./bounded-ttl-map";

/** How long a user's state is trusted before it is read again (ms). */
export const ACTIVE_USER_TTL_MS = 30_000;
export const MAX_CACHED_USERS = 5_000;

/** What the guard needs about a user: their role (null when they may not sign in) and the token cut-off. */
export interface UserAccess {
  role: UserRole | null;
  /** Access tokens issued before this (ms) are refused; 0 when none are. */
  tokensValidAfter: number;
}

interface CachedUser extends UserAccess {
  expiresAt: number;
}

/**
 * Whether the user behind an access token may still use the API. An access
 * token stays valid for its 15 minutes even after the account is disabled or
 * deleted; this check closes that window to at most ACTIVE_USER_TTL_MS, and
 * at once on this server, because the admin actions call `forget`.
 */
@Injectable()
export class ActiveUsers {
  private readonly cache = new BoundedTtlMap<CachedUser>(MAX_CACHED_USERS);

  constructor(private readonly prisma: PrismaService) {}

  /** The user's role (null when the account is gone or disabled) and token cut-off. */
  async accessOf(userId: string): Promise<UserAccess> {
    const cached = this.cache.get(userId);
    if (cached) return cached;

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, disabledAt: true, tokensValidAfter: true },
    });
    const access: UserAccess = {
      role: user && !user.disabledAt ? user.role : null,
      tokensValidAfter: user?.tokensValidAfter?.getTime() ?? 0,
    };
    this.cache.set(userId, { ...access, expiresAt: Date.now() + ACTIVE_USER_TTL_MS });
    return access;
  }

  /** Drops the cached state, so the next request reads the account again. */
  forget(userId: string): void {
    this.cache.delete(userId);
  }
}
