import { NotFoundException } from "@nestjs/common";
import { RevokeSessionUseCase } from "./revoke-session.use-case";

describe("RevokeSessionUseCase", () => {
  let refreshTokens: { revokeUserFamily: jest.Mock };
  let useCase: RevokeSessionUseCase;

  beforeEach(() => {
    refreshTokens = { revokeUserFamily: jest.fn().mockResolvedValue(true) };
    useCase = new RevokeSessionUseCase(refreshTokens as any);
  });

  it("revokes the user's session", async () => {
    await expect(useCase.execute("user-1", "fam-1")).resolves.toBeUndefined();
    expect(refreshTokens.revokeUserFamily).toHaveBeenCalledWith(
      "user-1",
      "fam-1",
      expect.any(Date),
    );
  });

  it("answers 404 when the user has no such active session", async () => {
    refreshTokens.revokeUserFamily.mockResolvedValue(false);
    await expect(useCase.execute("user-1", "fam-x")).rejects.toThrow(NotFoundException);
  });
});
