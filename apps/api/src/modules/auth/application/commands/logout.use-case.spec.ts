import { hashToken } from "../tokens";
import { LogoutUseCase } from "./logout.use-case";

describe("LogoutUseCase", () => {
  let refreshTokens: { findByHash: jest.Mock; revokeFamily: jest.Mock };
  let useCase: LogoutUseCase;

  beforeEach(() => {
    refreshTokens = {
      findByHash: jest.fn().mockResolvedValue({ familyId: "fam-1" }),
      revokeFamily: jest.fn(),
    };
    useCase = new LogoutUseCase(refreshTokens as any);
  });

  it("revokes the session family of the cookie", async () => {
    await useCase.execute("raw");
    expect(refreshTokens.findByHash).toHaveBeenCalledWith(hashToken("raw"));
    expect(refreshTokens.revokeFamily).toHaveBeenCalledWith("fam-1", expect.any(Date));
  });

  it("does nothing without a cookie", async () => {
    await useCase.execute(undefined);
    expect(refreshTokens.findByHash).not.toHaveBeenCalled();
  });

  it("does nothing for an unknown cookie", async () => {
    refreshTokens.findByHash.mockResolvedValue(null);
    await useCase.execute("raw");
    expect(refreshTokens.revokeFamily).not.toHaveBeenCalled();
  });
});
