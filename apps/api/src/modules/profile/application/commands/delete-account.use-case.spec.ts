import { Test, TestingModule } from "@nestjs/testing";
import { ConflictException, NotFoundException } from "@nestjs/common";
import { DeleteAccountUseCase } from "./delete-account.use-case";
import { PROFILE_REPOSITORY } from "../../domain/repositories/profile.repository.interface";
import { AUTH_USERS } from "../../domain/repositories/auth-users.interface";
import { DisconnectDriveUseCase } from "../../../google-drive/application/commands/disconnect-drive.use-case";
import { ActiveUsers } from "../../../../infrastructure/auth/active-users";

describe("DeleteAccountUseCase", () => {
  let useCase: DeleteAccountUseCase;
  let mockProfiles: { findById: jest.Mock; update: jest.Mock };
  let mockAuthUsers: { isLastAdminWithOthers: jest.Mock; delete: jest.Mock };
  let mockDisconnectDrive: { execute: jest.Mock };
  let mockActiveUsers: { forget: jest.Mock };

  const userId = "user-profile-1";

  beforeEach(async () => {
    mockProfiles = { findById: jest.fn().mockResolvedValue({ id: userId }), update: jest.fn() };
    mockAuthUsers = {
      isLastAdminWithOthers: jest.fn().mockResolvedValue(false),
      delete: jest.fn().mockResolvedValue(undefined),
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
    expect(mockAuthUsers.delete).not.toHaveBeenCalled();
  });

  it("lets the login delete fail loudly", async () => {
    mockAuthUsers.delete.mockRejectedValue(new Error("db down"));
    await expect(useCase.execute(userId)).rejects.toThrow("db down");
  });
});
