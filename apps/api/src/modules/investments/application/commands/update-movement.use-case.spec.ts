import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { UpdateMovementUseCase } from "./update-movement.use-case";
import {
  INVESTMENT_REPOSITORY,
  type IInvestmentRepository,
} from "../../domain/repositories/investment.repository.interface";
import { InvestmentEntity } from "../../domain/entities/investment.entity";
import { InvestmentType } from "@arcula/shared-types";

describe("UpdateMovementUseCase", () => {
  let useCase: UpdateMovementUseCase;
  let repo: jest.Mocked<IInvestmentRepository>;

  const userId = "user-1";
  const movementId = "mov-1";
  const investmentId = "inv-1";

  const parent = new InvestmentEntity({
    id: investmentId,
    userId,
    parentId: null,
    name: "SELIC",
    type: InvestmentType.TREASURY,
    amount: 1000,
    date: new Date(),
    isPlanned: false,
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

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
      providers: [UpdateMovementUseCase, { provide: INVESTMENT_REPOSITORY, useValue: repo }],
    }).compile();

    useCase = module.get<UpdateMovementUseCase>(UpdateMovementUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("updates an existing movement", async () => {
    repo.findMovementById.mockResolvedValue({ id: movementId, investmentId });
    repo.updateMovement.mockResolvedValue(parent);

    await useCase.execute(investmentId, movementId, userId, { amount: 750 });

    expect(repo.updateMovement).toHaveBeenCalledWith(
      movementId,
      userId,
      expect.objectContaining({ amount: 750 }),
      { locale: undefined },
    );
  });

  it("throws NotFound when the movement does not exist", async () => {
    repo.findMovementById.mockResolvedValue(null);

    await expect(useCase.execute(investmentId, movementId, userId, { amount: 1 })).rejects.toThrow(
      NotFoundException,
    );
    expect(repo.updateMovement).not.toHaveBeenCalled();
  });

  it("throws NotFound when the movement belongs to a different investment", async () => {
    repo.findMovementById.mockResolvedValue({ id: movementId, investmentId: "inv-other" });

    await expect(useCase.execute(investmentId, movementId, userId, { amount: 1 })).rejects.toThrow(
      NotFoundException,
    );
    expect(repo.updateMovement).not.toHaveBeenCalled();
  });
});
