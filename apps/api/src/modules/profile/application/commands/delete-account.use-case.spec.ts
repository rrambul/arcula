import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { DeleteAccountUseCase } from "./delete-account.use-case";
import { PROFILE_REPOSITORY } from "../../domain/repositories/profile.repository.interface";
import { AUTH_USERS } from "../../domain/repositories/auth-users.interface";
import { DisconnectDriveUseCase } from "../../../google-drive/application/commands/disconnect-drive.use-case";

describe("DeleteAccountUseCase", () => {
  let useCase: DeleteAccountUseCase;
  let mockProfiles: Record<
    | "findById"
    | "update"
    | "delete"
    | "markDeletionRequested"
    | "clearDeletionRequested"
    | "findDeletionRequestedBefore",
    jest.Mock
  >;
  let mockAuthUsers: { delete: jest.Mock };
  let mockDisconnectDrive: { execute: jest.Mock };

  const userId = "user-profile-1";

  beforeEach(async () => {
    mockProfiles = {
      findById: jest.fn().mockResolvedValue({ id: userId }),
      update: jest.fn(),
      delete: jest.fn().mockResolvedValue(undefined),
      markDeletionRequested: jest.fn().mockResolvedValue(undefined),
      clearDeletionRequested: jest.fn().mockResolvedValue(undefined),
      findDeletionRequestedBefore: jest.fn(),
    };
    mockAuthUsers = { delete: jest.fn().mockResolvedValue(undefined) };
    mockDisconnectDrive = { execute: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeleteAccountUseCase,
        { provide: PROFILE_REPOSITORY, useValue: mockProfiles },
        { provide: AUTH_USERS, useValue: mockAuthUsers },
        { provide: DisconnectDriveUseCase, useValue: mockDisconnectDrive },
      ],
    }).compile();

    useCase = module.get<DeleteAccountUseCase>(DeleteAccountUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  const order = (mock: jest.Mock) => mock.mock.invocationCallOrder[0]!;

  it("marks the profile, deletes the login, then cascades the rows", async () => {
    await useCase.execute(userId);

    expect(mockProfiles.markDeletionRequested).toHaveBeenCalledWith(userId, expect.any(Date));
    expect(mockAuthUsers.delete).toHaveBeenCalledWith(userId);
    expect(mockProfiles.delete).toHaveBeenCalledWith(userId);
    expect(order(mockProfiles.markDeletionRequested)).toBeLessThan(order(mockAuthUsers.delete));
    expect(order(mockAuthUsers.delete)).toBeLessThan(order(mockProfiles.delete));
    expect(mockProfiles.clearDeletionRequested).not.toHaveBeenCalled();
  });

  it("throws NotFoundException and touches nothing when there is no profile", async () => {
    mockProfiles.findById.mockResolvedValue(null);

    await expect(useCase.execute(userId)).rejects.toThrow(NotFoundException);

    expect(mockProfiles.markDeletionRequested).not.toHaveBeenCalled();
    expect(mockAuthUsers.delete).not.toHaveBeenCalled();
    expect(mockProfiles.delete).not.toHaveBeenCalled();
  });

  it("keeps every row and clears the mark when Supabase refuses, so the user can try again", async () => {
    mockAuthUsers.delete.mockRejectedValue(
      new Error("Failed to delete auth user: User not allowed"),
    );

    await expect(useCase.execute(userId)).rejects.toThrow(
      "Failed to delete auth user: User not allowed",
    );

    expect(mockProfiles.delete).not.toHaveBeenCalled();
    expect(mockProfiles.clearDeletionRequested).toHaveBeenCalledWith(userId);
  });

  it("leaves the mark for the sweep when the cascade fails after the login is gone", async () => {
    mockProfiles.delete.mockRejectedValue(new Error("connection lost"));

    await expect(useCase.execute(userId)).rejects.toThrow("connection lost");

    expect(mockAuthUsers.delete).toHaveBeenCalledWith(userId);
    expect(mockProfiles.clearDeletionRequested).not.toHaveBeenCalled();
  });

  it("disconnects Google Drive after the login is gone and before the cascade", async () => {
    await useCase.execute(userId);

    expect(mockDisconnectDrive.execute).toHaveBeenCalledWith(userId);
    expect(order(mockAuthUsers.delete)).toBeLessThan(order(mockDisconnectDrive.execute));
    expect(order(mockDisconnectDrive.execute)).toBeLessThan(order(mockProfiles.delete));
  });

  it("still deletes the account when Google refuses the disconnect", async () => {
    mockDisconnectDrive.execute.mockRejectedValue(new Error("google down"));

    await useCase.execute(userId);

    expect(mockProfiles.delete).toHaveBeenCalledWith(userId);
  });

  it("leaves Google Drive connected when Supabase refuses", async () => {
    mockAuthUsers.delete.mockRejectedValue(new Error("down"));

    await expect(useCase.execute(userId)).rejects.toThrow("down");

    expect(mockDisconnectDrive.execute).not.toHaveBeenCalled();
  });
});
