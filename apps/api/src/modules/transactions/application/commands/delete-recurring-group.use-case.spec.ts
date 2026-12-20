import { NotFoundException } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";
import { DeleteRecurringGroupUseCase } from "./delete-recurring-group.use-case";
import {
  TRANSACTION_REPOSITORY,
  type ITransactionRepository,
} from "../../domain/repositories/transaction.repository.interface";

describe("DeleteRecurringGroupUseCase", () => {
  let useCase: DeleteRecurringGroupUseCase;
  let mockRepository: jest.Mocked<ITransactionRepository>;

  const mockUserId = "user-123";
  const mockRecurringGroupId = "group-789";

  beforeEach(async () => {
    mockRepository = {
      create: jest.fn(),
      createMany: jest.fn(),
      findAll: jest.fn(),
      findByIdAndUserId: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      deleteByRecurringGroupId: jest.fn(),
      setRecurringGroupId: jest.fn(),
      findDatesByRecurringGroupId: jest.fn(),
      updateStatusMany: jest.fn(),
      reassignCategory: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeleteRecurringGroupUseCase,
        {
          provide: TRANSACTION_REPOSITORY,
          useValue: mockRepository,
        },
      ],
    }).compile();

    useCase = module.get<DeleteRecurringGroupUseCase>(DeleteRecurringGroupUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("should delete transactions by recurring group ID via repository", async () => {
    mockRepository.deleteByRecurringGroupId.mockResolvedValue(3);

    await useCase.execute(mockRecurringGroupId, mockUserId);

    expect(mockRepository.deleteByRecurringGroupId).toHaveBeenCalledWith(
      mockRecurringGroupId,
      mockUserId,
    );
    expect(mockRepository.deleteByRecurringGroupId).toHaveBeenCalledTimes(1);
  });

  it("should propagate repository errors", async () => {
    const error = new Error("Database error");
    mockRepository.deleteByRecurringGroupId.mockRejectedValue(error);

    await expect(useCase.execute(mockRecurringGroupId, mockUserId)).rejects.toThrow(
      "Database error",
    );
  });

  it("answers 404 when no row of the caller's is in the series", async () => {
    mockRepository.deleteByRecurringGroupId.mockResolvedValue(0);

    await expect(useCase.execute(mockRecurringGroupId, mockUserId)).rejects.toThrow(
      NotFoundException,
    );
  });

  it("should complete successfully when repository resolves", async () => {
    mockRepository.deleteByRecurringGroupId.mockResolvedValue(3);

    await expect(useCase.execute(mockRecurringGroupId, mockUserId)).resolves.toBeUndefined();
  });
});
