import { BadRequestException } from "@nestjs/common";
import { hashToken } from "../tokens";
import { ConfirmPasswordResetUseCase } from "./confirm-password-reset.use-case";

describe("ConfirmPasswordResetUseCase", () => {
  let users: { updatePasswordHash: jest.Mock };
  let refreshTokens: { revokeAllForUser: jest.Mock };
  let resetTokens: { consume: jest.Mock };
  let hasher: { hash: jest.Mock; verify: jest.Mock };
  let uow: { run: jest.Mock };
  let useCase: ConfirmPasswordResetUseCase;

  const input = { token: "raw-token", password: "new-password" };

  beforeEach(() => {
    users = { updatePasswordHash: jest.fn() };
    refreshTokens = { revokeAllForUser: jest.fn() };
    resetTokens = { consume: jest.fn().mockResolvedValue("user-1") };
    hasher = { hash: jest.fn().mockResolvedValue("new-hash"), verify: jest.fn() };
    uow = { run: jest.fn((work: () => Promise<unknown>) => work()) };
    useCase = new ConfirmPasswordResetUseCase(
      users as any,
      refreshTokens as any,
      resetTokens as any,
      hasher,
      uow,
    );
  });

  it("consumes the link, sets the password and signs out everywhere, in one unit of work", async () => {
    await useCase.execute(input);

    expect(resetTokens.consume).toHaveBeenCalledWith(hashToken("raw-token"), expect.any(Date));
    expect(users.updatePasswordHash).toHaveBeenCalledWith("user-1", "new-hash");
    const now = resetTokens.consume.mock.calls[0][1];
    expect(refreshTokens.revokeAllForUser).toHaveBeenCalledWith("user-1", now);
    expect(uow.run).toHaveBeenCalledTimes(1);
  });

  it("hashes the password before opening the unit of work", async () => {
    await useCase.execute(input);
    expect(hasher.hash.mock.invocationCallOrder[0]).toBeLessThan(
      uow.run.mock.invocationCallOrder[0]!,
    );
  });

  it("answers 400 for an invalid or expired link", async () => {
    resetTokens.consume.mockResolvedValue(null);
    await expect(useCase.execute(input)).rejects.toThrow(BadRequestException);
    expect(users.updatePasswordHash).not.toHaveBeenCalled();
    expect(refreshTokens.revokeAllForUser).not.toHaveBeenCalled();
  });
});
