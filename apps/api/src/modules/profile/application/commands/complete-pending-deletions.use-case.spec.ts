import { Test, TestingModule } from "@nestjs/testing";
import {
  CompletePendingDeletionsUseCase,
  STALE_DELETION_MS,
} from "./complete-pending-deletions.use-case";
import { PROFILE_REPOSITORY } from "../../domain/repositories/profile.repository.interface";
import { AUTH_USERS } from "../../domain/repositories/auth-users.interface";
import { DisconnectDriveUseCase } from "../../../google-drive/application/commands/disconnect-drive.use-case";

describe("CompletePendingDeletionsUseCase", () => {
  let useCase: CompletePendingDeletionsUseCase;
  let mockProfiles: { findDeletionRequestedBefore: jest.Mock; delete: jest.Mock };
  let mockAuthUsers: { delete: jest.Mock };
  let mockDisconnectDrive: { execute: jest.Mock };

  const now = new Date("2026-10-28T12:00:00Z");

  beforeEach(async () => {
    mockProfiles = {
      findDeletionRequestedBefore: jest.fn().mockResolvedValue([]),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    mockAuthUsers = { delete: jest.fn().mockResolvedValue(undefined) };
    mockDisconnectDrive = { execute: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CompletePendingDeletionsUseCase,
        { provide: PROFILE_REPOSITORY, useValue: mockProfiles },
        { provide: AUTH_USERS, useValue: mockAuthUsers },
        { provide: DisconnectDriveUseCase, useValue: mockDisconnectDrive },
      ],
    }).compile();

    useCase = module.get(CompletePendingDeletionsUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("only picks marks old enough not to belong to a deletion still in flight", async () => {
    await useCase.execute(now);

    expect(mockProfiles.findDeletionRequestedBefore).toHaveBeenCalledWith(
      new Date(now.getTime() - STALE_DELETION_MS),
    );
  });

  it("deletes the login again, then the rows, for each pending account", async () => {
    mockProfiles.findDeletionRequestedBefore.mockResolvedValue(["u1", "u2"]);

    await expect(useCase.execute(now)).resolves.toBe(2);

    expect(mockAuthUsers.delete.mock.calls).toEqual([["u1"], ["u2"]]);
    expect(mockProfiles.delete.mock.calls).toEqual([["u1"], ["u2"]]);
    expect(mockAuthUsers.delete.mock.invocationCallOrder[0]!).toBeLessThan(
      mockProfiles.delete.mock.invocationCallOrder[0]!,
    );
  });

  it("keeps the rows of an account whose login still cannot be deleted, and goes on with the rest", async () => {
    mockProfiles.findDeletionRequestedBefore.mockResolvedValue(["u1", "u2"]);
    mockAuthUsers.delete.mockRejectedValueOnce(new Error("down"));

    await expect(useCase.execute(now)).resolves.toBe(1);

    expect(mockProfiles.delete.mock.calls).toEqual([["u2"]]);
  });

  it("disconnects Google Drive between the login and the rows, and a failed disconnect stops nothing", async () => {
    mockProfiles.findDeletionRequestedBefore.mockResolvedValue(["u1", "u2"]);
    mockDisconnectDrive.execute.mockRejectedValueOnce(new Error("google down"));

    await expect(useCase.execute(now)).resolves.toBe(2);

    expect(mockDisconnectDrive.execute.mock.calls).toEqual([["u1"], ["u2"]]);
    expect(mockAuthUsers.delete.mock.invocationCallOrder[0]!).toBeLessThan(
      mockDisconnectDrive.execute.mock.invocationCallOrder[0]!,
    );
    expect(mockDisconnectDrive.execute.mock.invocationCallOrder[0]!).toBeLessThan(
      mockProfiles.delete.mock.invocationCallOrder[0]!,
    );
  });

  describe("handleCron", () => {
    it("logs only when it finished something", async () => {
      const log = jest.spyOn((useCase as any).logger, "log");

      await useCase.handleCron();
      expect(log).not.toHaveBeenCalled();

      mockProfiles.findDeletionRequestedBefore.mockResolvedValue(["u1"]);
      await useCase.handleCron();
      expect(log).toHaveBeenCalledWith("Finished 1 pending account deletions");
    });

    it("swallows a failed sweep rather than crashing the scheduler", async () => {
      mockProfiles.findDeletionRequestedBefore.mockRejectedValue(new Error("db down"));

      await expect(useCase.handleCron()).resolves.toBeUndefined();
    });
  });
});
