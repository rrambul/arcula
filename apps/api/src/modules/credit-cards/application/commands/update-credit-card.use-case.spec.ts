import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { UpdateCreditCardUseCase } from "./update-credit-card.use-case";
import {
  CREDIT_CARD_REPOSITORY,
  type ICreditCardRepository,
} from "../../domain/repositories/credit-card.repository.interface";
import { CreditCardEntity } from "../../domain/entities/credit-card.entity";
import type { UpdateCreditCardInput } from "@arcula/shared-validators";

describe("UpdateCreditCardUseCase", () => {
  let useCase: UpdateCreditCardUseCase;
  let mockRepository: jest.Mocked<ICreditCardRepository>;

  const mockUserId = "user-123";
  const mockCardId = "card-456";

  beforeEach(async () => {
    mockRepository = {
      findAllByUserId: jest.fn(),
      findByIdAndUserId: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UpdateCreditCardUseCase,
        { provide: CREDIT_CARD_REPOSITORY, useValue: mockRepository },
      ],
    }).compile();

    useCase = module.get<UpdateCreditCardUseCase>(UpdateCreditCardUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("should update credit card successfully", async () => {
    const existing = new CreditCardEntity({
      id: mockCardId,
      userId: mockUserId,
      name: "Old Name",
      brand: "Visa",
      creditLimit: 5000,
      closingDay: 10,
      dueDay: 15,
      color: "#ff0000",
      icon: "credit-card",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const updated = new CreditCardEntity({
      ...existing.toPlain(),
      name: "New Name",
      creditLimit: 10000,
    });

    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.update.mockResolvedValue(updated);

    const input: UpdateCreditCardInput = {
      name: "New Name",
      brand: "Visa",
      creditLimit: 10000,
      closingDay: 10,
      dueDay: 15,
      color: "#ff0000",
      icon: "credit-card",
    };

    const result = await useCase.execute(mockCardId, mockUserId, input);

    expect(mockRepository.findByIdAndUserId).toHaveBeenCalledWith(mockCardId, mockUserId);
    expect(mockRepository.update).toHaveBeenCalledWith(
      mockCardId,
      mockUserId,
      expect.objectContaining({
        name: "New Name",
        creditLimit: 10000,
      }),
    );
    expect(result.name).toBe("New Name");
  });

  it("should throw NotFoundException when credit card does not exist", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(null);

    const input: UpdateCreditCardInput = {
      name: "Test",
      creditLimit: 1000,
      closingDay: 5,
      dueDay: 10,
    };

    await expect(useCase.execute(mockCardId, mockUserId, input)).rejects.toThrow(NotFoundException);
    await expect(useCase.execute(mockCardId, mockUserId, input)).rejects.toThrow(
      "Credit card not found",
    );
  });

  it("should return plain object", async () => {
    const existing = new CreditCardEntity({
      id: mockCardId,
      userId: mockUserId,
      name: "Test Card",
      brand: null,
      creditLimit: 3000,
      closingDay: 20,
      dueDay: 25,
      color: null,
      icon: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.update.mockResolvedValue(existing);

    const input: UpdateCreditCardInput = {
      name: "Test Card",
      creditLimit: 3000,
      closingDay: 20,
      dueDay: 25,
    };

    const result = await useCase.execute(mockCardId, mockUserId, input);

    expect(result).toMatchObject({
      id: mockCardId,
      userId: mockUserId,
    });
  });
});
