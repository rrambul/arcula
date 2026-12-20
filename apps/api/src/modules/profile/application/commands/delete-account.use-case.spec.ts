import { Test, TestingModule } from "@nestjs/testing";
import { ConflictException, NotFoundException } from "@nestjs/common";
import { DeleteAccountUseCase } from "./delete-account.use-case";
import { PROFILE_REPOSITORY } from "../../domain/repositories/profile.repository.interface";
import { AUTH_USERS } from "../../domain/repositories/auth-users.interface";
import { DisconnectDriveUseCase } from "../../../google-drive/application/commands/disconnect-drive.use-case";
import { ActiveUsers } from "../../../../infrastructure/auth/active-users";
import { UNIT_OF_WORK } from "../../../../infrastructure/unit-of-work/unit-of-work";

describe("DeleteAccountUseCase", () => {
  let useCase: DeleteAccountUseCase;
  let mockProfiles: { findById: jest.Mock; update: jest.Mock };
  let mockAuthUsers: {
    isLastAdminWithOthers: jest.Mock;
    lockAdministration: jest.Mock;
    delete: jest.Mock;
  };
  let mockUow: { run: jest.Mock };
  let inside: boolean;
  let mockDisconnectDrive: { execute: jest.Mock };
  let mockActiveUsers: { forget: jest.Mock };

  const userId = "user-profile-1";

  beforeEach(async () => {
    mockProfiles = { findById: jest.fn().mockResolvedValue({ id: userId }), update: jest.fn() };
    mockAuthUsers = {
      isLastAdminWithOthers: jest.fn().mockResolvedValue(false),
      lockAdministration: jest.fn().mockResolvedValue(undefined),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    inside = false;
    mockUow = {
      run: jest.fn(async (work: () => Promise<unknown>) => {
        inside = true;
        try {
          return await work();
        } finally {
          inside = false;
        }
      }),
    };
    mockDisconnectDrive = { execute: jest.fn().mockResolvedValue(undefined) };
    mockActiveUsers = { forget: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeleteAccountUseCase,
        { provide: PROFILE_REPOSITORY, useValue: mockProfiles },
        { provide: AUTH_USERS, useValue: mockAuthUsers },
        { provide: DisconnectDriveUseCase, useValue: mockDisconnectDrive },
        { provide: ActiveUsers, useValue: mockActiveUsers },
        { provide: UNIT_OF_WORK, useValue: mockUow },
      ],
    }).compile();

    useCase = module.get<DeleteAccountUseCase>(DeleteAccountUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  const order = (mock: jest.Mock) => mock.mock.invocationCallOrder[0]!;

  it("disconnects Google Drive, then deletes the login", async () => {
    await useCase.execute(userId);

    expect(mockDisconnectDrive.execute).toHaveBeenCalledWith(userId);
    expect(mockAuthUsers.delete).toHaveBeenCalledWith(userId);
    expect(order(mockDisconnectDrive.execute)).toBeLessThan(order(mockAuthUsers.delete));
    // The guard's cache must not keep accepting the deleted user's token.
    expect(mockActiveUsers.forget).toHaveBeenCalledWith(userId);
  });

  it("locks administration, re-checks the last admin and deletes, in one unit of work", async () => {
    const seen: string[] = [];
    mockAuthUsers.lockAdministration.mockImplementation(() => seen.push(`lock:${inside}`));
    mockAuthUsers.isLastAdminWithOthers.mockImplementation(() => {
      seen.push(`check:${inside}`);
      return Promise.resolve(false);
    });
    mockAuthUsers.delete.mockImplementation(() => seen.push(`delete:${inside}`));
    mockDisconnectDrive.execute.mockImplementation(() => seen.push(`drive:${inside}`));
    mockActiveUsers.forget.mockImplementation(() => seen.push(`forget:${inside}`));

    await useCase.execute(userId);

    // The quick check runs before calling Google; the real one runs under the lock.
    expect(seen).toEqual([
      "check:false",
      "drive:false",
      "lock:true",
      "check:true",
      "delete:true",
      "forget:false",
    ]);
    expect(mockUow.run).toHaveBeenCalledTimes(1);
  });

  it("refuses when another admin left between the quick check and the lock", async () => {
    mockAuthUsers.isLastAdminWithOthers.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    await expect(useCase.execute(userId)).rejects.toThrow(ConflictException);
    expect(mockAuthUsers.lockAdministration).toHaveBeenCalled();
    expect(mockAuthUsers.delete).not.toHaveBeenCalled();
    expect(mockActiveUsers.forget).not.toHaveBeenCalled();
  });

  it("still deletes the account when the Drive disconnect fails", async () => {
    mockDisconnectDrive.execute.mockRejectedValue(new Error("Google is down"));
    await useCase.execute(userId);
    expect(mockAuthUsers.delete).toHaveBeenCalledWith(userId);
  });

  it("answers 404 when the profile does not exist", async () => {
    mockProfiles.findById.mockResolvedValue(null);
    await expect(useCase.execute(userId)).rejects.toThrow(NotFoundException);
    expect(mockAuthUsers.delete).not.toHaveBeenCalled();
  });

  it("refuses to delete the only admin while other users remain", async () => {
    mockAuthUsers.isLastAdminWithOthers.mockResolvedValue(true);
    await expect(useCase.execute(userId)).rejects.toThrow(ConflictException);
    expect(mockDisconnectDrive.execute).not.toHaveBeenCalled();
    expect(mockUow.run).not.toHaveBeenCalled();
    expect(mockAuthUsers.delete).not.toHaveBeenCalled();
  });

  it("lets the login delete fail loudly", async () => {
    mockAuthUsers.delete.mockRejectedValue(new Error("db down"));
    await expect(useCase.execute(userId)).rejects.toThrow("db down");
  });
});
