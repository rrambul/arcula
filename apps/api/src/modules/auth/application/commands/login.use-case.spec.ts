import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
import { UserRole } from "@arcula/shared-types";
import { UserEntity } from "../../domain/entities/user.entity";
import type { SessionIssuer } from "../session-issuer";
import { LoginAttempts, MAX_FAILURES } from "../login-attempts";
import { LoginUseCase, WRONG_CREDENTIALS } from "./login.use-case";

describe("LoginUseCase", () => {
  let attempts: LoginAttempts;
  let users: { findByEmail: jest.Mock };
  let hasher: { hash: jest.Mock; verify: jest.Mock };
  let sessions: { issue: jest.Mock };
  let useCase: LoginUseCase;

  const input = { email: "ana@example.com", password: "secret-password" };
  const issued = { session: { accessToken: "a" }, refreshToken: "r", refreshExpiresAt: new Date() };
  const makeUser = (disabledAt: Date | null = null) =>
    new UserEntity({
      id: "user-1",
      email: "ana@example.com",
      passwordHash: "real-hash",
      role: UserRole.MEMBER,
      disabledAt,
      createdAt: new Date(),
    });

  beforeEach(() => {
    users = { findByEmail: jest.fn().mockResolvedValue(makeUser()) };
    hasher = {
      hash: jest.fn().mockResolvedValue("dummy-hash"),
      verify: jest.fn().mockResolvedValue(true),
    };
    sessions = { issue: jest.fn().mockResolvedValue(issued) };
    attempts = new LoginAttempts();
    useCase = new LoginUseCase(
      users as any,
      hasher,
      sessions as unknown as SessionIssuer,
      attempts,
    );
  });

  it("issues a session for the right password", async () => {
    await expect(useCase.execute(input, "Firefox")).resolves.toBe(issued);
    expect(users.findByEmail).toHaveBeenCalledWith("ana@example.com");
    expect(hasher.verify).toHaveBeenCalledWith("real-hash", "secret-password");
    expect(hasher.hash).not.toHaveBeenCalled();
    expect(sessions.issue).toHaveBeenCalledWith(
      expect.objectContaining({ id: "user-1" }),
      "Firefox",
    );
  });

  it("still verifies against a dummy hash for an unknown email, computed once", async () => {
    users.findByEmail.mockResolvedValue(null);
    hasher.verify.mockResolvedValue(false);

    await expect(useCase.execute(input, null)).rejects.toThrow(
      new UnauthorizedException(WRONG_CREDENTIALS),
    );
    await expect(useCase.execute(input, null)).rejects.toThrow(WRONG_CREDENTIALS);

    expect(hasher.hash).toHaveBeenCalledTimes(1);
    expect(hasher.verify).toHaveBeenCalledTimes(2);
    expect(hasher.verify).toHaveBeenNthCalledWith(1, "dummy-hash", "secret-password");
    expect(hasher.verify).toHaveBeenNthCalledWith(2, "dummy-hash", "secret-password");
    expect(sessions.issue).not.toHaveBeenCalled();
  });

  it("refuses an unknown email even if the dummy hash were to match", async () => {
    users.findByEmail.mockResolvedValue(null);
    await expect(useCase.execute(input, null)).rejects.toThrow(WRONG_CREDENTIALS);
  });

  it("answers 401 with the same message for a wrong password", async () => {
    hasher.verify.mockResolvedValue(false);
    await expect(useCase.execute(input, null)).rejects.toThrow(
      new UnauthorizedException(WRONG_CREDENTIALS),
    );
    expect(sessions.issue).not.toHaveBeenCalled();
  });

  it("answers 401, not 403, for a disabled account with a wrong password", async () => {
    users.findByEmail.mockResolvedValue(makeUser(new Date()));
    hasher.verify.mockResolvedValue(false);
    await expect(useCase.execute(input, null)).rejects.toThrow(UnauthorizedException);
  });

  it("answers 403 for a disabled account only after the right password", async () => {
    users.findByEmail.mockResolvedValue(makeUser(new Date()));
    await expect(useCase.execute(input, null)).rejects.toThrow(ForbiddenException);
    expect(sessions.issue).not.toHaveBeenCalled();
  });

  it("locks the account after too many failures, without hashing again", async () => {
    users.findByEmail.mockResolvedValue(null);
    for (let i = 0; i < MAX_FAILURES; i++) {
      await expect(useCase.execute({ email: "a@b.co", password: "x" }, null)).rejects.toThrow();
    }
    const verifies = hasher.verify.mock.calls.length;
    await expect(useCase.execute({ email: "a@b.co", password: "x" }, null)).rejects.toMatchObject({
      status: 429,
    });
    expect(hasher.verify.mock.calls.length).toBe(verifies);
  });

  it("refuses even the right password while the account is locked", async () => {
    for (let i = 0; i < MAX_FAILURES; i++) attempts.recordFailure("ana@example.com");
    await expect(useCase.execute(input, null)).rejects.toMatchObject({ status: 429 });
    expect(users.findByEmail).not.toHaveBeenCalled();
    expect(sessions.issue).not.toHaveBeenCalled();
  });

  it("clears the account's failures after the right password", async () => {
    for (let i = 0; i < MAX_FAILURES - 1; i++) attempts.recordFailure("ana@example.com");
    await useCase.execute(input, null);
    attempts.recordFailure("ana@example.com");
    expect(attempts.lockedFor("ana@example.com")).toBe(0);
  });

  it("counts a wrong password as a failure for that account", async () => {
    hasher.verify.mockResolvedValue(false);
    const recordFailure = jest.spyOn(attempts, "recordFailure");
    await expect(useCase.execute(input, null)).rejects.toThrow();
    expect(recordFailure).toHaveBeenCalledWith("ana@example.com");
  });
});
