import { Test, TestingModule } from "@nestjs/testing";
import { CreateCreditCardUseCase } from "./create-credit-card.use-case";
import {
  CREDIT_CARD_REPOSITORY,
  type ICreditCardRepository,
} from "../../domain/repositories/credit-card.repository.interface";
import { CreditCardEntity } from "../../domain/entities/credit-card.entity";
import type { CreateCreditCardInput } from "@arcula/shared-validators";

describe("CreateCreditCardUseCase", () => {
  let useCase: CreateCreditCardUseCase;
  let mockRepository: jest.Mocked<ICreditCardRepository>;

  const mockUserId = "user-cc-1";
  const mockCardId = "card-1";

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
        CreateCreditCardUseCase,
        { provide: CREDIT_CARD_REPOSITORY, useValue: mockRepository },
      ],
    }).compile();

    useCase = module.get<CreateCreditCardUseCase>(CreateCreditCardUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  describe("happy path", () => {
    const input: CreateCreditCardInput = {
      name: "My Card",
      brand: "VISA",
      creditLimit: 5000,
      closingDay: 25,
      dueDay: 5,
      color: "#000000",
      icon: "visa-icon",
    };

    beforeEach(() => {
      const entity = new CreditCardEntity({
        id: mockCardId,
        userId: mockUserId,
        name: input.name,
        brand: input.brand ?? null,
        creditLimit: input.creditLimit,
        closingDay: input.closingDay,
        dueDay: input.dueDay,
        color: input.color ?? null,
        icon: input.icon ?? null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      mockRepository.create.mockResolvedValue(entity);
    });

    it("creates credit card and returns plain object", async () => {
      const result = await useCase.execute(mockUserId, input);

      expect(mockRepository.create).toHaveBeenCalledWith({
        userId: mockUserId,
        name: input.name,
        brand: input.brand,
        creditLimit: input.creditLimit,
        closingDay: input.closingDay,
        dueDay: input.dueDay,
        color: input.color,
        icon: input.icon,
      });

      expect(result).toMatchObject({ id: mockCardId, userId: mockUserId, name: input.name });
    });
  });

  describe("error cases", () => {
    it("propagates repository errors", async () => {
      const input: CreateCreditCardInput = {
        name: "X",
        brand: null,
        creditLimit: 1000,
        closingDay: 1,
        dueDay: 10,
        color: null,
        icon: null,
      };
      mockRepository.create.mockRejectedValue(new Error("db error"));

      await expect(useCase.execute(mockUserId, input)).rejects.toThrow("db error");
      expect(mockRepository.create).toHaveBeenCalled();
    });
  });
});
