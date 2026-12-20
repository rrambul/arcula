import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { ConfigService } from "@nestjs/config";
import { createClient } from "@supabase/supabase-js";
import { createHash } from "crypto";
import type { Request } from "express";
import { IS_PUBLIC_KEY } from "./public.decorator";
import { PrismaService } from "../prisma/prisma.service";

/** TTL for cached user verification (ms) */
export const USER_CACHE_TTL = 60_000;
/** How long a profile is assumed to exist before it is checked again (ms). */
export const PROFILE_CACHE_TTL = 60 * 60_000;
/**
 * Upper bound on entries per cache. Both maps are keyed by request input
 * (token hashes, user ids), so without a cap a flood of distinct tokens would
 * grow them without limit.
 */
export const MAX_CACHE_ENTRIES = 5_000;

interface CachedUser {
  userId: string;
  expiresAt: number;
}

/**
 * Bounded TTL map. Inserting past the cap first sweeps expired entries and,
 * if that is not enough, evicts the oldest-inserted entries.
 */
export class BoundedTtlMap<V extends { expiresAt: number }> {
  private readonly map = new Map<string, V>();

  constructor(private readonly maxEntries: number) {}

  get size(): number {
    return this.map.size;
  }

  /** Returns the live value, deleting (and not returning) an expired one. */
  get(key: string, now = Date.now()): V | undefined {
    const value = this.map.get(key);
    if (!value) return undefined;
    if (value.expiresAt <= now) {
      this.map.delete(key);
      return undefined;
    }
    return value;
  }

  set(key: string, value: V, now = Date.now()): void {
    // Re-insert so the entry moves to the end (newest) of the insertion order.
    this.map.delete(key);
    if (this.map.size >= this.maxEntries) {
      this.sweep(now);
      while (this.map.size >= this.maxEntries) {
        const oldest = this.map.keys().next();
        if (oldest.done) break;
        this.map.delete(oldest.value);
      }
    }
    this.map.set(key, value);
  }

  delete(key: string): void {
    this.map.delete(key);
  }

  private sweep(now: number): void {
    for (const [key, value] of this.map) {
      if (value.expiresAt <= now) this.map.delete(key);
    }
  }
}

@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  private supabase: ReturnType<typeof createClient>;
  private tokenCache = new BoundedTtlMap<CachedUser>(MAX_CACHE_ENTRIES);
  private knownProfiles = new BoundedTtlMap<{ expiresAt: number }>(MAX_CACHE_ENTRIES);

  constructor(
    private config: ConfigService,
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {
    const url = this.config.getOrThrow<string>("SUPABASE_URL");
    const key = this.config.getOrThrow<string>("SUPABASE_SERVICE_ROLE_KEY");
    this.supabase = createClient(url, key);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractToken(request);

    if (!token) {
      throw new UnauthorizedException("Missing authorization token");
    }

    let userId: string;

    const tokenHash = createHash("sha256").update(token).digest("hex");

    const cached = this.tokenCache.get(tokenHash);
    if (cached) {
      userId = cached.userId;
    } else {
      // getClaims verifies the signature locally against the project's cached
      // JWKS (no auth server round trip); for symmetric (HS*) tokens it falls
      // back to a getUser call itself.
      const { data, error } = await this.supabase.auth.getClaims(token);

      if (error || !data?.claims.sub) {
        throw new UnauthorizedException("Invalid or expired token");
      }

      userId = data.claims.sub;

      const now = Date.now();
      this.tokenCache.set(tokenHash, {
        userId,
        // Never trust a cached token past its own expiry.
        expiresAt: Math.min(now + USER_CACHE_TTL, data.claims.exp * 1000),
      });
    }

    (request as Request & { userId: string }).userId = userId;

    // Auto-create the profile unless we confirmed it recently. The entry
    // expires so an account deleted elsewhere is re-checked, not assumed.
    if (!this.knownProfiles.get(userId)) {
      await this.ensureProfile(userId, token);
      this.knownProfiles.set(userId, { expiresAt: Date.now() + PROFILE_CACHE_TTL });
    }

    return true;
  }

  private async ensureProfile(userId: string, token: string): Promise<void> {
    const existing = await this.prisma.profile.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (existing) return;

    // A locally verified token stays valid until it expires (up to an hour),
    // even after the account was deleted. Ask the auth server whether the
    // login still exists before creating a profile, or a deleted user's
    // leftover token would bring their profile back.
    const { data, error } = await this.supabase.auth.getUser(token);
    if (error || data.user.id !== userId) {
      throw new UnauthorizedException("Invalid or expired token");
    }

    await this.prisma.profile.upsert({
      where: { id: userId },
      create: {
        id: userId,
        // Use the email's local part as a friendlier default than the full
        // address; the user sets their real name during onboarding.
        displayName: data.user.email?.split("@")[0] || "User",
      },
      update: {},
    });
  }

  private extractToken(request: Request): string | null {
    const authorization = request.headers.authorization;
    if (!authorization) return null;

    const [type, token] = authorization.split(" ");
    return type === "Bearer" && token ? token : null;
  }
}
