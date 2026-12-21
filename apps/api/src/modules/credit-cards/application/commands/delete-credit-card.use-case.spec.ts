import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { DeleteCreditCardUseCase } from "./delete-credit-card.use-case";
import {
  CREDIT_CARD_REPOSITORY,
  type ICreditCardRepository,
} from "../../domain/repositories/credit-card.repository.interface";
import { CreditCardEntity } from "../../domain/entities/credit-card.entity";

describe("DeleteCreditCardUseCase", () => {
  let useCase: DeleteCreditCardUseCase;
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
        DeleteCreditCardUseCase,
        { provide: CREDIT_CARD_REPOSITORY, useValue: mockRepository },
      ],
    }).compile();

    useCase = module.get<DeleteCreditCardUseCase>(DeleteCreditCardUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("should delete credit card successfully", async () => {
    const existing = new CreditCardEntity({
      id: mockCardId,
      userId: mockUserId,
      name: "Test Card",
      brand: null,
      creditLimit: 5000,
      closingDay: 10,
      dueDay: 15,
      color: null,
      icon: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.delete.mockResolvedValue(true);

    await useCase.execute(mockCardId, mockUserId);

    expect(mockRepository.findByIdAndUserId).toHaveBeenCalledWith(mockCardId, mockUserId);
    expect(mockRepository.delete).toHaveBeenCalledWith(mockCardId, mockUserId);
  });

  it("should throw NotFoundException when credit card does not exist", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(null);

    await expect(useCase.execute(mockCardId, mockUserId)).rejects.toThrow(NotFoundException);
    await expect(useCase.execute(mockCardId, mockUserId)).rejects.toThrow("Credit card not found");
    expect(mockRepository.delete).not.toHaveBeenCalled();
  });

  it("should not return any value", async () => {
    const existing = new CreditCardEntity({
      id: mockCardId,
      userId: mockUserId,
      name: "Test Card",
      brand: "Mastercard",
      creditLimit: 2000,
      closingDay: 5,
      dueDay: 10,
      color: "#00ff00",
      icon: "card",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.delete.mockResolvedValue(true);

    await expect(useCase.execute(mockCardId, mockUserId)).resolves.toBeUndefined();
  });
});
