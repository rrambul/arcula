import { ACTIVE_USER_TTL_MS, ActiveUsers } from "./active-users";

describe("ActiveUsers", () => {
  let findUnique: jest.Mock;
  let users: ActiveUsers;

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date("2026-01-01T00:00:00Z") });
    findUnique = jest.fn().mockResolvedValue({ role: "MEMBER", disabledAt: null });
    users = new ActiveUsers({ user: { findUnique } } as any);
  });

  afterEach(() => jest.useRealTimers());

  it("reads the role and disabled state of the user", async () => {
    await expect(users.roleOf("user-1")).resolves.toBe("MEMBER");
    expect(findUnique).toHaveBeenCalledWith({
      where: { id: "user-1" },
      select: { role: true, disabledAt: true },
    });
  });

  it("caches the answer for ACTIVE_USER_TTL_MS", async () => {
    await users.roleOf("user-1");
    jest.advanceTimersByTime(ACTIVE_USER_TTL_MS - 1);
    await expect(users.roleOf("user-1")).resolves.toBe("MEMBER");
    expect(findUnique).toHaveBeenCalledTimes(1);

    findUnique.mockResolvedValue({ role: "ADMIN", disabledAt: null });
    jest.advanceTimersByTime(1);
    await expect(users.roleOf("user-1")).resolves.toBe("ADMIN");
    expect(findUnique).toHaveBeenCalledTimes(2);
  });

  it("returns null for a missing user, and caches that too", async () => {
    findUnique.mockResolvedValue(null);
    await expect(users.roleOf("ghost")).resolves.toBeNull();
    await expect(users.roleOf("ghost")).resolves.toBeNull();
    expect(findUnique).toHaveBeenCalledTimes(1);
  });

  it("returns null for a disabled user", async () => {
    findUnique.mockResolvedValue({ role: "ADMIN", disabledAt: new Date() });
    await expect(users.roleOf("user-1")).resolves.toBeNull();
  });

  it("keeps one cache entry per user", async () => {
    findUnique.mockResolvedValueOnce({ role: "ADMIN", disabledAt: null });
    await expect(users.roleOf("admin")).resolves.toBe("ADMIN");
    await expect(users.roleOf("member")).resolves.toBe("MEMBER");
    expect(findUnique).toHaveBeenCalledTimes(2);
  });

  it("re-reads the user after forget", async () => {
    await users.roleOf("user-1");
    users.forget("user-1");
    findUnique.mockResolvedValue({ role: "MEMBER", disabledAt: new Date() });
    await expect(users.roleOf("user-1")).resolves.toBeNull();
    expect(findUnique).toHaveBeenCalledTimes(2);
  });
});
