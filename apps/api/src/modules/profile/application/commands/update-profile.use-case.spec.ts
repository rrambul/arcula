import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { UpdateProfileUseCase } from "./update-profile.use-case";
import { PROFILE_REPOSITORY } from "../../domain/repositories/profile.repository.interface";

describe("UpdateProfileUseCase", () => {
  let useCase: UpdateProfileUseCase;
  let mockProfiles: any;

  const userId = "user-profile-1";

  beforeEach(async () => {
    mockProfiles = {
      findById: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [UpdateProfileUseCase, { provide: PROFILE_REPOSITORY, useValue: mockProfiles }],
    }).compile();

    useCase = module.get<UpdateProfileUseCase>(UpdateProfileUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("updates profile displayName", async () => {
    const existing = {
      id: userId,
      displayName: "Old Name",
      currency: "BRL",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const updated = { ...existing, displayName: "New Name" };

    mockProfiles.findById.mockResolvedValue(existing);
    mockProfiles.update.mockResolvedValue(updated);

    const result = await useCase.execute(userId, { displayName: "New Name" });

    expect(result.displayName).toBe("New Name");
    expect(mockProfiles.update).toHaveBeenCalledWith(userId, { displayName: "New Name" });
  });

  it("updates profile currency", async () => {
    const existing = {
      id: userId,
      displayName: "John",
      currency: "BRL",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const updated = { ...existing, currency: "USD" };

    mockProfiles.findById.mockResolvedValue(existing);
    mockProfiles.update.mockResolvedValue(updated);

    const result = await useCase.execute(userId, { currency: "USD" });

    expect(result.currency).toBe("USD");
  });

  it("marks the profile as onboarded", async () => {
    const now = new Date();
    const existing = {
      id: userId,
      displayName: "John",
      currency: "BRL",
      onboardedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const updated = { ...existing, onboardedAt: now };

    mockProfiles.findById.mockResolvedValue(existing);
    mockProfiles.update.mockResolvedValue(updated);

    const result = await useCase.execute(userId, { onboardedAt: now });

    expect(result.onboardedAt).toBe(now);
    expect(mockProfiles.update).toHaveBeenCalledWith(userId, { onboardedAt: now });
  });

  it("throws NotFoundException when profile does not exist", async () => {
    mockProfiles.findById.mockResolvedValue(null);

    await expect(useCase.execute(userId, { displayName: "New" })).rejects.toThrow(
      NotFoundException,
    );
  });
});
