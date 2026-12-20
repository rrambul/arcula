import { Test, TestingModule } from "@nestjs/testing";
import { ExecutionContext, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { ConfigService } from "@nestjs/config";
import {
  BoundedTtlMap,
  MAX_CACHE_ENTRIES,
  PROFILE_CACHE_TTL,
  SupabaseAuthGuard,
  USER_CACHE_TTL,
} from "./supabase-auth.guard";
import { PrismaService } from "../prisma/prisma.service";

const mockGetClaims = jest.fn();
const mockGetUser = jest.fn();

jest.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: {
      getClaims: mockGetClaims,
      getUser: mockGetUser,
    },
  }),
}));

/** An `exp` (seconds) comfortably past the token cache TTL. */
function farExp(): number {
  return Math.floor(Date.now() / 1000) + 3600;
}

function claimsFor(sub: string, exp = farExp()) {
  return { data: { claims: { sub, exp } }, error: null };
}

function userFor(id: string, email?: string) {
  return { data: { user: { id, email } }, error: null };
}

describe("SupabaseAuthGuard", () => {
  let guard: SupabaseAuthGuard;
  let reflector: Reflector;
  let mockPrisma: { profile: { upsert: jest.Mock; findUnique: jest.Mock } };

  beforeEach(async () => {
    mockGetClaims.mockReset();
    mockGetUser.mockReset();
    // By default the login still exists and matches whatever sub was verified.
    mockGetUser.mockImplementation(async () => userFor("unused"));
    mockPrisma = {
      profile: {
        upsert: jest.fn().mockResolvedValue({}),
        findUnique: jest.fn().mockResolvedValue(null),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SupabaseAuthGuard,
        {
          provide: ConfigService,
          useValue: {
            getOrThrow: jest.fn((key: string) => {
              if (key === "SUPABASE_URL") return "https://test.supabase.co";
              if (key === "SUPABASE_SERVICE_ROLE_KEY") return "test-service-key";
              return "";
            }),
          },
        },
        {
          provide: Reflector,
          useValue: { getAllAndOverride: jest.fn() },
        },
        {
          provide: PrismaService,
          useValue: mockPrisma,
        },
      ],
    }).compile();

    guard = module.get<SupabaseAuthGuard>(SupabaseAuthGuard);
    reflector = module.get<Reflector>(Reflector);
  });

  function createMockContext(authorization?: string): ExecutionContext {
    const request = {
      headers: { authorization },
    } as any;

    return {
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as unknown as ExecutionContext;
  }

  function ctxFor(token: string): ExecutionContext {
    return createMockContext(`Bearer ${token}`);
  }

  /** A verified token for `id` whose login still exists with `email`. */
  function signedIn(id: string, email?: string) {
    mockGetClaims.mockResolvedValue(claimsFor(id));
    mockGetUser.mockResolvedValue(userFor(id, email));
  }

  it("allows public endpoints without token", async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(true);
    const ctx = createMockContext();

    const result = await guard.canActivate(ctx);

    expect(result).toBe(true);
  });

  it("throws UnauthorizedException when no token provided", async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(false);
    const ctx = createMockContext();

    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
    await expect(guard.canActivate(ctx)).rejects.toThrow("Missing authorization token");
  });

  it("throws UnauthorizedException for non-Bearer token", async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(false);
    const ctx = createMockContext("Basic abc123");

    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it("throws UnauthorizedException when the token fails verification", async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(false);
    mockGetClaims.mockResolvedValue({ data: null, error: { message: "JWT has expired" } });
    const ctx = createMockContext("Bearer expired-token");

    await expect(guard.canActivate(ctx)).rejects.toThrow("Invalid or expired token");
    expect(mockPrisma.profile.findUnique).not.toHaveBeenCalled();
  });

  it("throws UnauthorizedException when the claims carry no subject", async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(false);
    mockGetClaims.mockResolvedValue({ data: { claims: { exp: farExp() } }, error: null });

    await expect(guard.canActivate(ctxFor("no-sub"))).rejects.toThrow("Invalid or expired token");
  });

  it("verifies the token locally with getClaims and sets userId on the request", async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(false);
    mockGetClaims.mockResolvedValue(claimsFor("user-abc"));
    mockPrisma.profile.findUnique.mockResolvedValue({ id: "user-abc" });

    const request = { headers: { authorization: "Bearer valid-token" } } as any;
    const ctx = {
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as unknown as ExecutionContext;

    const result = await guard.canActivate(ctx);

    expect(result).toBe(true);
    expect(request.userId).toBe("user-abc");
    expect(mockGetClaims).toHaveBeenCalledWith("valid-token");
  });

  it("creates the profile on first request when it is missing and the login exists", async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(false);
    signedIn("new-user", "new@test.com");

    await guard.canActivate(ctxFor("new-token"));

    expect(mockPrisma.profile.findUnique).toHaveBeenCalledWith({
      where: { id: "new-user" },
      select: { id: true },
    });
    expect(mockGetUser).toHaveBeenCalledWith("new-token");
    expect(mockPrisma.profile.upsert).toHaveBeenCalledWith({
      where: { id: "new-user" },
      create: { id: "new-user", displayName: "new" },
      update: {},
    });
  });

  it('falls back to "User" when the login has no email', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(false);
    signedIn("no-email-user");

    await guard.canActivate(ctxFor("no-email-token"));

    expect(mockPrisma.profile.upsert).toHaveBeenCalledWith({
      where: { id: "no-email-user" },
      create: { id: "no-email-user", displayName: "User" },
      update: {},
    });
  });

  it("skips getUser and the upsert when the profile already exists", async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(false);
    mockGetClaims.mockResolvedValue(claimsFor("existing-user"));
    mockPrisma.profile.findUnique.mockResolvedValue({ id: "existing-user" });

    await expect(guard.canActivate(ctxFor("existing-token"))).resolves.toBe(true);

    expect(mockGetUser).not.toHaveBeenCalled();
    expect(mockPrisma.profile.upsert).not.toHaveBeenCalled();
  });

  it("rejects a valid token whose login was deleted and does not re-create the profile", async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(false);
    mockGetClaims.mockResolvedValue(claimsFor("deleted-user"));
    mockGetUser.mockResolvedValue({ data: { user: null }, error: { message: "User not found" } });

    await expect(guard.canActivate(ctxFor("leftover-token"))).rejects.toThrow(
      "Invalid or expired token",
    );
    expect(mockPrisma.profile.upsert).not.toHaveBeenCalled();

    // Not remembered as known: the next request checks again.
    await expect(guard.canActivate(ctxFor("leftover-token"))).rejects.toThrow(
      UnauthorizedException,
    );
    expect(mockPrisma.profile.findUnique).toHaveBeenCalledTimes(2);
  });

  it("rejects when the auth server returns a different user than the token claims", async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(false);
    mockGetClaims.mockResolvedValue(claimsFor("claimed-user"));
    mockGetUser.mockResolvedValue(userFor("someone-else", "x@test.com"));

    await expect(guard.canActivate(ctxFor("odd-token"))).rejects.toThrow(
      "Invalid or expired token",
    );
    expect(mockPrisma.profile.upsert).not.toHaveBeenCalled();
  });

  it("skips the profile check for an already-known userId", async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(false);
    signedIn("repeat-user", "repeat@test.com");

    await guard.canActivate(ctxFor("token-1"));
    await guard.canActivate(ctxFor("token-1"));

    expect(mockPrisma.profile.findUnique).toHaveBeenCalledTimes(1);
    expect(mockPrisma.profile.upsert).toHaveBeenCalledTimes(1);
  });

  it("throws UnauthorizedException for Bearer header with empty token", async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(false);
    const ctx = createMockContext("Bearer ");

    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
    await expect(guard.canActivate(ctx)).rejects.toThrow("Missing authorization token");
  });

  it("deletes expired cache and re-verifies the token", async () => {
    jest.useFakeTimers();
    try {
      (reflector.getAllAndOverride as jest.Mock).mockReturnValue(false);
      signedIn("timed-user", "timed@test.com");

      await guard.canActivate(ctxFor("timed-token"));
      expect(mockGetClaims).toHaveBeenCalledTimes(1);

      jest.advanceTimersByTime(USER_CACHE_TTL + 1_000);

      await guard.canActivate(ctxFor("timed-token"));
      expect(mockGetClaims).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });

  it("caps the cached verification at the token expiry", async () => {
    jest.useFakeTimers();
    try {
      (reflector.getAllAndOverride as jest.Mock).mockReturnValue(false);
      // The token expires 10 s from now, well inside the cache TTL.
      const exp = Math.floor(Date.now() / 1000) + 10;
      mockGetClaims.mockResolvedValue(claimsFor("short-user", exp));
      mockPrisma.profile.findUnique.mockResolvedValue({ id: "short-user" });

      await guard.canActivate(ctxFor("short-token"));
      jest.advanceTimersByTime(5_000);
      await guard.canActivate(ctxFor("short-token"));
      expect(mockGetClaims).toHaveBeenCalledTimes(1);

      jest.advanceTimersByTime(6_000);
      await guard.canActivate(ctxFor("short-token"));
      expect(mockGetClaims).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });

  it("caches token verification on subsequent calls", async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(false);
    signedIn("cached-user", "cached@test.com");

    await guard.canActivate(ctxFor("same-token"));
    await guard.canActivate(ctxFor("same-token"));

    expect(mockGetClaims).toHaveBeenCalledTimes(1);
  });

  it("re-checks the profile once the known-profile entry expires", async () => {
    jest.useFakeTimers();
    try {
      (reflector.getAllAndOverride as jest.Mock).mockReturnValue(false);
      signedIn("ttl-user", "ttl@test.com");

      await guard.canActivate(ctxFor("ttl-token"));
      await guard.canActivate(ctxFor("ttl-token"));
      expect(mockPrisma.profile.findUnique).toHaveBeenCalledTimes(1);
      expect(mockPrisma.profile.upsert).toHaveBeenCalledTimes(1);

      jest.advanceTimersByTime(PROFILE_CACHE_TTL + 1);

      await guard.canActivate(ctxFor("ttl-token"));
      expect(mockPrisma.profile.findUnique).toHaveBeenCalledTimes(2);
      expect(mockPrisma.profile.upsert).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });

  it("evicts the oldest cached token once the cache is full", async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(false);
    const exp = farExp();
    mockGetClaims.mockImplementation(async (token: string) => claimsFor(`user-of-${token}`, exp));
    mockPrisma.profile.findUnique.mockImplementation(async ({ where }: any) => ({ id: where.id }));

    await guard.canActivate(ctxFor("first"));
    for (let i = 1; i < MAX_CACHE_ENTRIES; i++) {
      await guard.canActivate(ctxFor(`t${i}`));
    }
    expect(mockGetClaims).toHaveBeenCalledTimes(MAX_CACHE_ENTRIES);

    // Still cached: the cache is exactly full, nothing evicted yet.
    await guard.canActivate(ctxFor("first"));
    expect(mockGetClaims).toHaveBeenCalledTimes(MAX_CACHE_ENTRIES);

    // One more distinct token pushes past the cap → the oldest-inserted entry
    // ('first'; a cache hit does not re-order, insertion order == expiry
    // order) is evicted and must be re-verified. 't1' stays cached.
    await guard.canActivate(ctxFor("overflow"));
    expect(mockGetClaims).toHaveBeenCalledTimes(MAX_CACHE_ENTRIES + 1);
    await guard.canActivate(ctxFor("t1"));
    expect(mockGetClaims).toHaveBeenCalledTimes(MAX_CACHE_ENTRIES + 1);
    await guard.canActivate(ctxFor("first"));
    expect(mockGetClaims).toHaveBeenCalledTimes(MAX_CACHE_ENTRIES + 2);
  });
});

describe("BoundedTtlMap", () => {
  it("returns live entries and drops expired ones on read", () => {
    const map = new BoundedTtlMap<{ expiresAt: number }>(10);
    map.set("a", { expiresAt: 100 }, 0);
    expect(map.get("a", 50)).toEqual({ expiresAt: 100 });
    expect(map.get("a", 100)).toBeUndefined();
    expect(map.size).toBe(0);
    expect(map.get("missing")).toBeUndefined();
  });

  it("sweeps expired entries before evicting live ones at the cap", () => {
    const map = new BoundedTtlMap<{ expiresAt: number }>(3);
    map.set("expired", { expiresAt: 10 }, 0);
    map.set("live-1", { expiresAt: 1000 }, 0);
    map.set("live-2", { expiresAt: 1000 }, 0);
    expect(map.size).toBe(3);

    map.set("new", { expiresAt: 1000 }, 500);

    expect(map.size).toBe(3);
    expect(map.get("expired", 500)).toBeUndefined();
    expect(map.get("live-1", 500)).toBeDefined();
    expect(map.get("live-2", 500)).toBeDefined();
    expect(map.get("new", 500)).toBeDefined();
  });

  it("evicts the oldest-inserted live entries when the sweep is not enough", () => {
    const map = new BoundedTtlMap<{ expiresAt: number }>(2);
    map.set("a", { expiresAt: 1000 }, 0);
    map.set("b", { expiresAt: 1000 }, 0);
    map.set("c", { expiresAt: 1000 }, 0);

    expect(map.size).toBe(2);
    expect(map.get("a", 0)).toBeUndefined();
    expect(map.get("b", 0)).toBeDefined();
    expect(map.get("c", 0)).toBeDefined();
  });

  it("moves a re-set key to the newest position", () => {
    const map = new BoundedTtlMap<{ expiresAt: number }>(2);
    map.set("a", { expiresAt: 1000 }, 0);
    map.set("b", { expiresAt: 1000 }, 0);
    map.set("a", { expiresAt: 2000 }, 0); // refresh → 'b' is now the oldest
    map.set("c", { expiresAt: 1000 }, 0);

    expect(map.get("b", 0)).toBeUndefined();
    expect(map.get("a", 0)).toEqual({ expiresAt: 2000 });
    expect(map.get("c", 0)).toBeDefined();
  });

  it("delete removes an entry", () => {
    const map = new BoundedTtlMap<{ expiresAt: number }>(2);
    map.set("a", { expiresAt: 1000 }, 0);
    map.delete("a");
    expect(map.size).toBe(0);
  });
});
