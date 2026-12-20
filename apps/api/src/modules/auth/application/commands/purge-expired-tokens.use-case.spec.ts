import { Logger } from "@nestjs/common";
import { KEEP_DEAD_TOKENS_MS, PurgeExpiredTokensUseCase } from "./purge-expired-tokens.use-case";

describe("PurgeExpiredTokensUseCase", () => {
  let refreshTokens: { purge: jest.Mock };
  let resetTokens: { purge: jest.Mock };
  let invites: { purge: jest.Mock };
  let useCase: PurgeExpiredTokensUseCase;
  let log: jest.SpyInstance;
  let warn: jest.SpyInstance;

  const now = new Date("2026-03-10T00:00:00Z");

  beforeEach(() => {
    refreshTokens = { purge: jest.fn().mockResolvedValue(3) };
    resetTokens = { purge: jest.fn().mockResolvedValue(2) };
    invites = { purge: jest.fn().mockResolvedValue(1) };
    useCase = new PurgeExpiredTokensUseCase(
      refreshTokens as any,
      resetTokens as any,
      invites as any,
    );
    log = jest.spyOn(Logger.prototype, "log").mockImplementation(() => undefined);
    warn = jest.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it("purges all three kinds before the keep window and sums the counts", async () => {
    await expect(useCase.execute(now)).resolves.toBe(6);
    const before = new Date(now.getTime() - KEEP_DEAD_TOKENS_MS);
    expect(before).toEqual(new Date("2026-03-03T00:00:00Z"));
    expect(refreshTokens.purge).toHaveBeenCalledWith(before);
    expect(resetTokens.purge).toHaveBeenCalledWith(before);
    expect(invites.purge).toHaveBeenCalledWith(before);
  });

  it("logs how many rows the cron removed", async () => {
    await useCase.handleCron();
    expect(log).toHaveBeenCalledWith("Purged 6 expired tokens and invites");
  });

  it("logs nothing when the cron removed nothing", async () => {
    refreshTokens.purge.mockResolvedValue(0);
    resetTokens.purge.mockResolvedValue(0);
    invites.purge.mockResolvedValue(0);
    await useCase.handleCron();
    expect(log).not.toHaveBeenCalled();
  });

  it("logs and swallows a failure in the cron", async () => {
    invites.purge.mockRejectedValue(new Error("db down"));
    await expect(useCase.handleCron()).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith("Token purge failed: db down");
  });
});
