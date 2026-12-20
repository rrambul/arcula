import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { DeleteMovementUseCase } from "./delete-movement.use-case";
import {
  INVESTMENT_REPOSITORY,
  type IInvestmentRepository,
} from "../../domain/repositories/investment.repository.interface";

describe("DeleteMovementUseCase", () => {
  let useCase: DeleteMovementUseCase;
  let repo: jest.Mocked<IInvestmentRepository>;

  const userId = "user-1";
  const movementId = "mov-1";
  const investmentId = "inv-1";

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
      providers: [DeleteMovementUseCase, { provide: INVESTMENT_REPOSITORY, useValue: repo }],
    }).compile();

    useCase = module.get<DeleteMovementUseCase>(DeleteMovementUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("deletes an existing movement", async () => {
    repo.findMovementById.mockResolvedValue({ id: movementId, investmentId });
    repo.deleteMovement.mockResolvedValue(undefined);

    await useCase.execute(investmentId, movementId, userId);

    expect(repo.deleteMovement).toHaveBeenCalledWith(movementId, userId);
  });

  it("throws NotFound when the movement does not exist", async () => {
    repo.findMovementById.mockResolvedValue(null);

    await expect(useCase.execute(investmentId, movementId, userId)).rejects.toThrow(
      NotFoundException,
    );
    expect(repo.deleteMovement).not.toHaveBeenCalled();
  });

  it("throws NotFound when the movement belongs to a different investment", async () => {
    repo.findMovementById.mockResolvedValue({ id: movementId, investmentId: "inv-other" });

    await expect(useCase.execute(investmentId, movementId, userId)).rejects.toThrow(
      NotFoundException,
    );
    expect(repo.deleteMovement).not.toHaveBeenCalled();
  });
});
