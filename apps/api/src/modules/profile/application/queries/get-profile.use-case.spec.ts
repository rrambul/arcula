import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { GetProfileUseCase } from "./get-profile.use-case";
import { PROFILE_REPOSITORY } from "../../domain/repositories/profile.repository.interface";

describe("GetProfileUseCase", () => {
  let useCase: GetProfileUseCase;
  let mockProfiles: any;

  const userId = "user-profile-1";

  beforeEach(async () => {
    mockProfiles = { findById: jest.fn(), update: jest.fn(), delete: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [GetProfileUseCase, { provide: PROFILE_REPOSITORY, useValue: mockProfiles }],
    }).compile();

    useCase = module.get<GetProfileUseCase>(GetProfileUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("returns profile for existing user", async () => {
    const profile = {
      id: userId,
      displayName: "John",
      currency: "BRL",
      createdAt: new Date("2026-01-01"),
      updatedAt: new Date("2026-01-02"),
    };

    mockProfiles.findById.mockResolvedValue(profile);

    const result = await useCase.execute(userId);

    expect(result).toEqual(profile);
    expect(mockProfiles.findById).toHaveBeenCalledWith(userId);
  });

  it("throws NotFoundException when profile does not exist", async () => {
    mockProfiles.findById.mockResolvedValue(null);

    await expect(useCase.execute(userId)).rejects.toThrow(NotFoundException);
  });
});
