import { ConflictException } from "@nestjs/common";
import { UserRole } from "@arcula/shared-types";
import { UserEntity } from "../../domain/entities/user.entity";
import type { SessionIssuer } from "../session-issuer";
import { SetupUseCase } from "./setup.use-case";

describe("SetupUseCase", () => {
  let users: { createFirstAdmin: jest.Mock };
  let hasher: { hash: jest.Mock; verify: jest.Mock };
  let sessions: { issue: jest.Mock };
  let useCase: SetupUseCase;

  const input = { email: "ana@example.com", password: "secret-password", displayName: "Ana" };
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
    useCase = new SetupUseCase(users as any, hasher, sessions as unknown as SessionIssuer);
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

  it("answers 409 when the install is already set up", async () => {
    users.createFirstAdmin.mockResolvedValue(null);
    await expect(useCase.execute(input, null)).rejects.toThrow(ConflictException);
    expect(sessions.issue).not.toHaveBeenCalled();
  });
});
