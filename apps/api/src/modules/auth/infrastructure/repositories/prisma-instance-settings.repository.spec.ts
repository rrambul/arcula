import { SignupMode } from "@arcula/shared-types";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import { PrismaInstanceSettingsRepository } from "./prisma-instance-settings.repository";

describe("PrismaInstanceSettingsRepository", () => {
  let db: any;
  let repo: PrismaInstanceSettingsRepository;

  beforeEach(() => {
    db = { instanceSettings: { findUnique: jest.fn(), upsert: jest.fn() } };
    repo = new PrismaInstanceSettingsRepository(new PrismaUnitOfWork(db));
  });

  it("reads the single settings row", async () => {
    db.instanceSettings.findUnique.mockResolvedValue({ id: 1, signupMode: "OPEN" });
    await expect(repo.get()).resolves.toEqual({ signupMode: SignupMode.OPEN });
    expect(db.instanceSettings.findUnique).toHaveBeenCalledWith({ where: { id: 1 } });
  });

  it("defaults to invite-only when no row exists", async () => {
    db.instanceSettings.findUnique.mockResolvedValue(null);
    await expect(repo.get()).resolves.toEqual({ signupMode: SignupMode.INVITE_ONLY });
  });

  it("upserts the signup mode on the single row", async () => {
    db.instanceSettings.upsert.mockResolvedValue({ id: 1, signupMode: "OPEN" });
    await expect(repo.setSignupMode(SignupMode.OPEN)).resolves.toEqual({
      signupMode: SignupMode.OPEN,
    });
    expect(db.instanceSettings.upsert).toHaveBeenCalledWith({
      where: { id: 1 },
      create: { id: 1, signupMode: "OPEN" },
      update: { signupMode: "OPEN" },
    });
  });
});
