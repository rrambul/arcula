import { Test, TestingModule } from "@nestjs/testing";
import { ListCreditCardsUseCase } from "./list-credit-cards.use-case";
import {
  CREDIT_CARD_REPOSITORY,
  type ICreditCardRepository,
} from "../../domain/repositories/credit-card.repository.interface";
import { CreditCardEntity } from "../../domain/entities/credit-card.entity";

describe("ListCreditCardsUseCase", () => {
  let useCase: ListCreditCardsUseCase;
  let mockRepository: jest.Mocked<ICreditCardRepository>;

  const mockUserId = "user-123";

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
        ListCreditCardsUseCase,
        { provide: CREDIT_CARD_REPOSITORY, useValue: mockRepository },
      ],
    }).compile();

    useCase = module.get<ListCreditCardsUseCase>(ListCreditCardsUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("should return empty array when no cards exist", async () => {
    mockRepository.findAllByUserId.mockResolvedValue([]);

    const result = await useCase.execute(mockUserId);

    expect(result).toEqual([]);
    expect(mockRepository.findAllByUserId).toHaveBeenCalledWith(mockUserId);
  });

  it("should return list of credit cards", async () => {
    const cards = [
      new CreditCardEntity({
        id: "card-1",
        userId: mockUserId,
        name: "Visa Gold",
        brand: "Visa",
        creditLimit: 10000,
        closingDay: 10,
        dueDay: 15,
        color: "#FFD700",
        icon: "credit-card",
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
      new CreditCardEntity({
        id: "card-2",
        userId: mockUserId,
        name: "Mastercard Platinum",
        brand: "Mastercard",
        creditLimit: 15000,
        closingDay: 5,
        dueDay: 10,
        color: "#C0C0C0",
        icon: "card",
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    ];

    mockRepository.findAllByUserId.mockResolvedValue(cards);

    const result = await useCase.execute(mockUserId);

    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      id: "card-1",
      name: "Visa Gold",
      creditLimit: 10000,
    });
    expect(result[1]).toMatchObject({
      id: "card-2",
      name: "Mastercard Platinum",
      creditLimit: 15000,
    });
  });

  it("should return plain objects", async () => {
    const cards = [
      new CreditCardEntity({
        id: "card-1",
        userId: mockUserId,
        name: "Test Card",
        brand: null,
        creditLimit: 5000,
        closingDay: 20,
        dueDay: 25,
        color: null,
        icon: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    ];

    mockRepository.findAllByUserId.mockResolvedValue(cards);

    const result = await useCase.execute(mockUserId);

    expect(result[0]).toMatchObject({
      id: "card-1",
      userId: mockUserId,
    });
  });
});
