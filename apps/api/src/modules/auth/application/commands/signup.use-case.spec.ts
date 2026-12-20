import { BadRequestException, ConflictException, ForbiddenException } from "@nestjs/common";
import { SignupMode, UserRole } from "@arcula/shared-types";
import { UserEntity } from "../../domain/entities/user.entity";
import { EmailTakenError } from "../../domain/errors";
import type { SessionIssuer } from "../session-issuer";
import { hashToken } from "../tokens";
import { SignupUseCase } from "./signup.use-case";

describe("SignupUseCase", () => {
  let users: { create: jest.Mock };
  let invites: { consume: jest.Mock; isUsable: jest.Mock };
  let settings: { get: jest.Mock; setSignupMode: jest.Mock };
  let hasher: { hash: jest.Mock; verify: jest.Mock };
  let uow: { run: jest.Mock };
  let sessions: { issue: jest.Mock };
  let useCase: SignupUseCase;

  const input = { email: "bia@example.com", password: "secret-password", displayName: "Bia" };
  const withInvite = { ...input, inviteToken: "invite-raw" };
  const created = new UserEntity({
    id: "user-2",
    email: "bia@example.com",
    passwordHash: "hash",
    role: UserRole.MEMBER,
    disabledAt: null,
    createdAt: new Date(),
  });
  const issued = { session: { accessToken: "a" }, refreshToken: "r", refreshExpiresAt: new Date() };
  const invite = (overrides: Record<string, unknown> = {}) => ({
    id: "inv-1",
    email: null,
    role: UserRole.MEMBER,
    expiresAt: new Date(),
    usedAt: new Date(),
    createdAt: new Date(),
    ...overrides,
  });

  beforeEach(() => {
    users = { create: jest.fn().mockResolvedValue(created) };
    invites = {
      consume: jest.fn().mockResolvedValue(invite()),
      isUsable: jest.fn().mockResolvedValue(true),
    };
    settings = {
      get: jest.fn().mockResolvedValue({ signupMode: SignupMode.INVITE_ONLY }),
      setSignupMode: jest.fn(),
    };
    hasher = { hash: jest.fn().mockResolvedValue("hash"), verify: jest.fn() };
    uow = { run: jest.fn((work: () => Promise<unknown>) => work()) };
    sessions = { issue: jest.fn().mockResolvedValue(issued) };
    useCase = new SignupUseCase(
      users as any,
      invites as any,
      settings,
      hasher,
      uow,
      sessions as unknown as SessionIssuer,
    );
  });

  it("hashes the password before opening the unit of work", async () => {
    await useCase.execute(withInvite, null);
    expect(hasher.hash).toHaveBeenCalledWith("secret-password");
    expect(hasher.hash.mock.invocationCallOrder[0]).toBeLessThan(
      uow.run.mock.invocationCallOrder[0]!,
    );
  });

  describe("with an invite", () => {
    it("consumes the invite and creates the account with the invite's role", async () => {
      invites.consume.mockResolvedValue(invite({ role: UserRole.ADMIN }));
      await expect(useCase.execute(withInvite, "Firefox")).resolves.toBe(issued);

      expect(invites.consume).toHaveBeenCalledWith(hashToken("invite-raw"), expect.any(Date));
      expect(settings.get).not.toHaveBeenCalled();
      expect(users.create).toHaveBeenCalledWith({
        email: "bia@example.com",
        passwordHash: "hash",
        role: UserRole.ADMIN,
        displayName: "Bia",
      });
      expect(sessions.issue).toHaveBeenCalledWith(created, "Firefox");
    });

    it("accepts an invite locked to the same email", async () => {
      invites.consume.mockResolvedValue(invite({ email: "bia@example.com" }));
      await expect(useCase.execute(withInvite, null)).resolves.toBe(issued);
    });

    it("answers 400 for an invite that is not usable, before hashing or writing", async () => {
      invites.isUsable.mockResolvedValue(false);
      await expect(useCase.execute(withInvite, null)).rejects.toThrow(
        new BadRequestException("This invite link is not valid or has expired."),
      );
      expect(invites.isUsable).toHaveBeenCalledWith(hashToken("invite-raw"), expect.any(Date));
      expect(hasher.hash).not.toHaveBeenCalled();
      expect(uow.run).not.toHaveBeenCalled();
      expect(settings.get).not.toHaveBeenCalled();
    });

    it("answers 400 when the invite was used between the check and the unit of work", async () => {
      invites.consume.mockResolvedValue(null);
      await expect(useCase.execute(withInvite, null)).rejects.toThrow(
        new BadRequestException("This invite link is not valid or has expired."),
      );
      expect(users.create).not.toHaveBeenCalled();
    });

    it("answers 400 for an invite locked to another email", async () => {
      invites.consume.mockResolvedValue(invite({ email: "other@example.com" }));
      await expect(useCase.execute(withInvite, null)).rejects.toThrow(
        new BadRequestException("This invite is for a different email address."),
      );
      expect(users.create).not.toHaveBeenCalled();
    });
  });

  describe("without an invite", () => {
    it("answers 403 while sign-up is invite-only, before hashing or writing", async () => {
      await expect(useCase.execute(input, null)).rejects.toThrow(ForbiddenException);
      expect(invites.isUsable).not.toHaveBeenCalled();
      expect(invites.consume).not.toHaveBeenCalled();
      expect(hasher.hash).not.toHaveBeenCalled();
      expect(uow.run).not.toHaveBeenCalled();
      expect(users.create).not.toHaveBeenCalled();
    });

    it("answers 403 when sign-up closed between the check and the unit of work", async () => {
      settings.get
        .mockResolvedValueOnce({ signupMode: SignupMode.OPEN })
        .mockResolvedValueOnce({ signupMode: SignupMode.INVITE_ONLY });
      await expect(useCase.execute(input, null)).rejects.toThrow(ForbiddenException);
      expect(hasher.hash).toHaveBeenCalled();
      expect(users.create).not.toHaveBeenCalled();
    });

    it("creates a member when sign-up is open", async () => {
      settings.get.mockResolvedValue({ signupMode: SignupMode.OPEN });
      await expect(useCase.execute(input, null)).resolves.toBe(issued);
      expect(users.create).toHaveBeenCalledWith(expect.objectContaining({ role: UserRole.MEMBER }));
    });
  });

  it("answers 409 when the email is taken", async () => {
    users.create.mockRejectedValue(new EmailTakenError());
    await expect(useCase.execute(withInvite, null)).rejects.toThrow(ConflictException);
    expect(sessions.issue).not.toHaveBeenCalled();
  });

  it("rethrows other errors", async () => {
    const error = new Error("db down");
    users.create.mockRejectedValue(error);
    await expect(useCase.execute(withInvite, null)).rejects.toBe(error);
  });
});
