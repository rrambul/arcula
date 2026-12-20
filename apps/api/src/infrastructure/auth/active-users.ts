import { Injectable } from "@nestjs/common";
import type { UserRole } from "@arcula/database";
import { PrismaService } from "../prisma/prisma.service";
import { BoundedTtlMap } from "./bounded-ttl-map";

/** How long a user's state is trusted before it is read again (ms). */
export const ACTIVE_USER_TTL_MS = 30_000;
export const MAX_CACHED_USERS = 5_000;

interface CachedUser {
  role: UserRole | null;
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

  /** The user's role when the account exists and is enabled, else null. */
  async roleOf(userId: string): Promise<UserRole | null> {
    const cached = this.cache.get(userId);
    if (cached) return cached.role;

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, disabledAt: true },
    });
    const role = user && !user.disabledAt ? user.role : null;
    this.cache.set(userId, { role, expiresAt: Date.now() + ACTIVE_USER_TTL_MS });
    return role;
  }

  /** Drops the cached state, so the next request reads the account again. */
  forget(userId: string): void {
    this.cache.delete(userId);
  }
}
