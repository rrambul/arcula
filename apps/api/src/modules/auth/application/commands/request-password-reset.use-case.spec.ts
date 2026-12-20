import { Logger } from "@nestjs/common";
import { UserRole } from "@arcula/shared-types";
import { UserEntity } from "../../domain/entities/user.entity";
import { EMAILED_RESET_TTL_MS, type ResetLinks } from "../reset-links";
import { resetEmail } from "../reset-email";
import { RequestPasswordResetUseCase } from "./request-password-reset.use-case";

describe("RequestPasswordResetUseCase", () => {
  let users: { findByEmail: jest.Mock };
  let mailer: { enabled: boolean; send: jest.Mock };
  let links: { create: jest.Mock };
  let useCase: RequestPasswordResetUseCase;
  let error: jest.SpyInstance;

  const url = "https://money.example.com/update-password?token=t";
  const makeUser = (disabledAt: Date | null = null) =>
    new UserEntity({
      id: "user-1",
      email: "ana@example.com",
      passwordHash: "hash",
      role: UserRole.MEMBER,
      disabledAt,
      createdAt: new Date(),
    });

  beforeEach(() => {
    users = { findByEmail: jest.fn().mockResolvedValue(makeUser()) };
    mailer = { enabled: true, send: jest.fn().mockResolvedValue(undefined) };
    links = { create: jest.fn().mockResolvedValue({ url, expiresAt: "x" }) };
    useCase = new RequestPasswordResetUseCase(users as any, mailer, links as unknown as ResetLinks);
    error = jest.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it("mails a one-hour link in the requested language", async () => {
    await useCase.execute("ana@example.com", "en").sent;
    expect(users.findByEmail).toHaveBeenCalledWith("ana@example.com");
    expect(links.create).toHaveBeenCalledWith("user-1", EMAILED_RESET_TTL_MS);
    expect(mailer.send).toHaveBeenCalledWith({ to: "ana@example.com", ...resetEmail(url, "en") });
  });

  it("returns before any lookup, so the timing reveals nothing", () => {
    users.findByEmail.mockReturnValue(new Promise(() => undefined));
    const result = useCase.execute("ana@example.com", "pt-BR");
    expect(result.sent).toBeInstanceOf(Promise);
    expect(mailer.send).not.toHaveBeenCalled();
  });

  it("logs and swallows a lookup failure", async () => {
    users.findByEmail.mockRejectedValue(new Error("db down"));
    await expect(useCase.execute("ana@example.com", "pt-BR").sent).resolves.toBeUndefined();
    expect(error).toHaveBeenCalledWith("Could not send a reset email: db down");
  });

  it("does nothing when email is off", async () => {
    mailer.enabled = false;
    await useCase.execute("ana@example.com", "pt-BR").sent;
    expect(users.findByEmail).not.toHaveBeenCalled();
    expect(links.create).not.toHaveBeenCalled();
  });

  it("does nothing for an unknown email", async () => {
    users.findByEmail.mockResolvedValue(null);
    await useCase.execute("ghost@example.com", "pt-BR").sent;
    expect(links.create).not.toHaveBeenCalled();
    expect(mailer.send).not.toHaveBeenCalled();
  });

  it("does nothing for a disabled account", async () => {
    users.findByEmail.mockResolvedValue(makeUser(new Date()));
    await useCase.execute("ana@example.com", "pt-BR").sent;
    expect(links.create).not.toHaveBeenCalled();
  });

  it("logs and swallows a send failure", async () => {
    mailer.send.mockRejectedValue(new Error("SMTP refused"));
    await expect(useCase.execute("ana@example.com", "pt-BR").sent).resolves.toBeUndefined();
    expect(error).toHaveBeenCalledWith("Could not send a reset email: SMTP refused");
  });
});
