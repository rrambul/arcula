import { hashToken } from "../tokens";
import { LogoutUseCase } from "./logout.use-case";

describe("LogoutUseCase", () => {
  let refreshTokens: { findByHash: jest.Mock; revokeFamily: jest.Mock; lockFamily: jest.Mock };
  let uow: { run: jest.Mock };
  let inside: boolean;
  let useCase: LogoutUseCase;

  beforeEach(() => {
    inside = false;
    refreshTokens = {
      findByHash: jest.fn().mockResolvedValue({ familyId: "fam-1" }),
      revokeFamily: jest.fn(() => expect(inside).toBe(true)),
      lockFamily: jest.fn(() => expect(inside).toBe(true)),
    };
    uow = {
      run: jest.fn(async (work: () => Promise<unknown>) => {
        inside = true;
        try {
          return await work();
        } finally {
          inside = false;
        }
      }),
    };
    useCase = new LogoutUseCase(refreshTokens as any, uow);
  });

  it("revokes the session family of the cookie", async () => {
    await useCase.execute("raw");
    expect(refreshTokens.findByHash).toHaveBeenCalledWith(hashToken("raw"));
    expect(refreshTokens.revokeFamily).toHaveBeenCalledWith("fam-1", expect.any(Date));
  });

  it("locks the family before revoking it, in one unit of work", async () => {
    await useCase.execute("raw");
    expect(uow.run).toHaveBeenCalledTimes(1);
    expect(refreshTokens.lockFamily).toHaveBeenCalledWith("fam-1");
    expect(refreshTokens.lockFamily.mock.invocationCallOrder[0]).toBeLessThan(
      refreshTokens.revokeFamily.mock.invocationCallOrder[0]!,
    );
  });

  it("does nothing without a cookie", async () => {
    await useCase.execute(undefined);
    expect(refreshTokens.findByHash).not.toHaveBeenCalled();
    expect(uow.run).not.toHaveBeenCalled();
  });

  it("does nothing for an unknown cookie", async () => {
    refreshTokens.findByHash.mockResolvedValue(null);
    await useCase.execute("raw");
    expect(refreshTokens.revokeFamily).not.toHaveBeenCalled();
    expect(refreshTokens.lockFamily).not.toHaveBeenCalled();
    expect(uow.run).not.toHaveBeenCalled();
  });
});
