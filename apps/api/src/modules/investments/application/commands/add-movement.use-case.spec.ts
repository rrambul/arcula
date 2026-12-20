import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { AddMovementUseCase } from "./add-movement.use-case";
import {
  INVESTMENT_REPOSITORY,
  type IInvestmentRepository,
} from "../../domain/repositories/investment.repository.interface";
import { InvestmentEntity } from "../../domain/entities/investment.entity";
import { InvestmentType, MovementType } from "@arcula/shared-types";
import type { CreateMovementInput } from "@arcula/shared-validators";

describe("AddMovementUseCase", () => {
  let useCase: AddMovementUseCase;
  let repo: jest.Mocked<IInvestmentRepository>;

  const userId = "user-1";
  const investmentId = "inv-1";

  const parent = new InvestmentEntity({
    id: investmentId,
    userId,
    parentId: null,
    name: "SELIC",
    type: InvestmentType.TREASURY,
    amount: 1000,
    date: new Date("2026-04-01"),
    isPlanned: false,
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  const input: CreateMovementInput = {
    type: MovementType.APORTE,
    amount: 500,
    date: new Date("2026-05-01"),
    isPlanned: false,
    recordTransaction: true,
    notes: null,
  };

  beforeEach(async () => {
    repo = {
      findAllByUserId: jest.fn(),
      findByIdAndUserId: jest.fn(),
      create: jest.fn(),
      createMovement: jest.fn(),
      updateMovement: jest.fn(),
      deleteMovement: jest.fn(),
      findMovementById: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [AddMovementUseCase, { provide: INVESTMENT_REPOSITORY, useValue: repo }],
    }).compile();

    useCase = module.get<AddMovementUseCase>(AddMovementUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("creates a movement on an existing investment", async () => {
    repo.findByIdAndUserId.mockResolvedValue(parent);
    repo.createMovement.mockResolvedValue(parent);

    await useCase.execute(investmentId, userId, input);

    expect(repo.createMovement).toHaveBeenCalledWith(
      {
        userId,
        investmentId,
        type: MovementType.APORTE,
        amount: 500,
        date: input.date,
        isPlanned: false,
        notes: null,
      },
      { locale: undefined, recordTransaction: true },
    );
  });

  it("hands the locale to the repository so the linked transaction is filed in the right language", async () => {
    repo.findByIdAndUserId.mockResolvedValue(parent);
    repo.createMovement.mockResolvedValue(parent);

    await useCase.execute(investmentId, userId, input, "en");

    expect(repo.createMovement).toHaveBeenCalledWith(expect.anything(), {
      locale: "en",
      recordTransaction: true,
    });
  });

  it("passes the choice not to record a transaction on to the repository", async () => {
    repo.findByIdAndUserId.mockResolvedValue(parent);
    repo.createMovement.mockResolvedValue(parent);

    await useCase.execute(investmentId, userId, { ...input, recordTransaction: false });

    expect(repo.createMovement).toHaveBeenCalledWith(expect.anything(), {
      locale: undefined,
      recordTransaction: false,
    });
  });

  it("throws NotFound when the investment does not exist", async () => {
    repo.findByIdAndUserId.mockResolvedValue(null);

    await expect(useCase.execute(investmentId, userId, input)).rejects.toThrow(NotFoundException);
    expect(repo.createMovement).not.toHaveBeenCalled();
  });

  it("supports a withdrawal (resgate) movement", async () => {
    repo.findByIdAndUserId.mockResolvedValue(parent);
    repo.createMovement.mockResolvedValue(parent);

    await useCase.execute(investmentId, userId, {
      ...input,
      type: MovementType.RESGATE,
      amount: 300,
    });

    expect(repo.createMovement).toHaveBeenCalledWith(
      expect.objectContaining({ type: MovementType.RESGATE, amount: 300 }),
      expect.anything(),
    );
  });
});
