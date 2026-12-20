import { hashToken } from "../tokens";
import { ListSessionsUseCase } from "./list-sessions.use-case";

describe("ListSessionsUseCase", () => {
  let refreshTokens: { listActive: jest.Mock; findByHash: jest.Mock };
  let useCase: ListSessionsUseCase;

  const token = (familyId: string, userId = "user-1") => ({
    id: `rt-${familyId}`,
    userId,
    familyId,
    expiresAt: new Date("2026-04-01T00:00:00Z"),
    revokedAt: null,
    userAgent: familyId === "fam-1" ? "Firefox" : null,
    createdAt: new Date("2026-03-01T00:00:00Z"),
  });

  beforeEach(() => {
    refreshTokens = {
      listActive: jest.fn().mockResolvedValue([token("fam-1"), token("fam-2")]),
      findByHash: jest.fn().mockResolvedValue(token("fam-1")),
    };
    useCase = new ListSessionsUseCase(refreshTokens as any);
  });

  it("lists the active sessions and marks the current one", async () => {
    await expect(useCase.execute("user-1", "raw")).resolves.toEqual([
      {
        id: "fam-1",
        userAgent: "Firefox",
        lastActiveAt: "2026-03-01T00:00:00.000Z",
        current: true,
      },
      { id: "fam-2", userAgent: null, lastActiveAt: "2026-03-01T00:00:00.000Z", current: false },
    ]);
    expect(refreshTokens.listActive).toHaveBeenCalledWith("user-1", expect.any(Date));
    expect(refreshTokens.findByHash).toHaveBeenCalledWith(hashToken("raw"));
  });

  it("marks none current without a cookie", async () => {
    const sessions = await useCase.execute("user-1", undefined);
    expect(refreshTokens.findByHash).not.toHaveBeenCalled();
    expect(sessions.every((s) => !s.current)).toBe(true);
  });

  it("marks none current when the cookie belongs to another user", async () => {
    refreshTokens.findByHash.mockResolvedValue(token("fam-1", "user-2"));
    const sessions = await useCase.execute("user-1", "raw");
    expect(sessions.every((s) => !s.current)).toBe(true);
  });

  it("marks none current for an unknown cookie", async () => {
    refreshTokens.findByHash.mockResolvedValue(null);
    const sessions = await useCase.execute("user-1", "raw");
    expect(sessions.every((s) => !s.current)).toBe(true);
  });
});
