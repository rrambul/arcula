import { ConflictException, ForbiddenException } from "@nestjs/common";
import { UserRole } from "@arcula/shared-types";
import { UserEntity } from "../../domain/entities/user.entity";
import type { SessionIssuer } from "../session-issuer";
import type { SetupCode } from "../setup-code";
import { SetupUseCase } from "./setup.use-case";

describe("SetupUseCase", () => {
  let users: { createFirstAdmin: jest.Mock };
  let hasher: { hash: jest.Mock; verify: jest.Mock };
  let sessions: { issue: jest.Mock };
  let setupCode: { matches: jest.Mock; clear: jest.Mock };
  let useCase: SetupUseCase;

  const input = {
    setupCode: "ABCD-EFGH-JKMN",
    email: "ana@example.com",
    password: "secret-password",
    displayName: "Ana",
  };
  const admin = new UserEntity({
    id: "user-1",
    email: "ana@example.com",
    passwordHash: "hash",
    role: UserRole.ADMIN,
    disabledAt: null,
    createdAt: new Date(),
  });
  const issued = { session: { accessToken: "a" }, refreshToken: "r", refreshExpiresAt: new Date() };

  beforeEach(() => {
    users = { createFirstAdmin: jest.fn().mockResolvedValue(admin) };
    hasher = { hash: jest.fn().mockResolvedValue("hash"), verify: jest.fn() };
    sessions = { issue: jest.fn().mockResolvedValue(issued) };
    setupCode = { matches: jest.fn().mockReturnValue(true), clear: jest.fn() };
    useCase = new SetupUseCase(
      users as any,
      hasher,
      sessions as unknown as SessionIssuer,
      setupCode as unknown as SetupCode,
    );
  });

  it("creates the first admin with the hashed password and signs it in", async () => {
    await expect(useCase.execute(input, "Firefox")).resolves.toBe(issued);
    expect(hasher.hash).toHaveBeenCalledWith("secret-password");
    expect(users.createFirstAdmin).toHaveBeenCalledWith({
      email: "ana@example.com",
      passwordHash: "hash",
      displayName: "Ana",
    });
    expect(sessions.issue).toHaveBeenCalledWith(admin, "Firefox");
  });

  it("spends the setup code once the admin exists", async () => {
    await useCase.execute(input, null);
    expect(setupCode.matches).toHaveBeenCalledWith("ABCD-EFGH-JKMN");
    expect(setupCode.clear).toHaveBeenCalledTimes(1);
    expect(setupCode.clear.mock.invocationCallOrder[0]).toBeGreaterThan(
      users.createFirstAdmin.mock.invocationCallOrder[0]!,
    );
  });

  it("answers 403 for a wrong setup code, before hashing or writing", async () => {
    setupCode.matches.mockReturnValue(false);
    await expect(useCase.execute(input, null)).rejects.toThrow(ForbiddenException);
    expect(hasher.hash).not.toHaveBeenCalled();
    expect(users.createFirstAdmin).not.toHaveBeenCalled();
    expect(setupCode.clear).not.toHaveBeenCalled();
    expect(sessions.issue).not.toHaveBeenCalled();
  });

  it("answers 409 when the install is already set up", async () => {
    users.createFirstAdmin.mockResolvedValue(null);
    await expect(useCase.execute(input, null)).rejects.toThrow(ConflictException);
    expect(sessions.issue).not.toHaveBeenCalled();
    expect(setupCode.clear).not.toHaveBeenCalled();
  });
});
