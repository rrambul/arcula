import { Test, TestingModule } from "@nestjs/testing";
import { CopyMonthUseCase } from "./copy-month.use-case";
import {
  TRANSACTION_REPOSITORY,
  type ITransactionRepository,
} from "../../domain/repositories/transaction.repository.interface";
import { TransactionEntity } from "../../domain/entities/transaction.entity";
import { TransactionType, TransactionStatus } from "@arcula/shared-types";

function makeEntity(overrides: Partial<ConstructorParameters<typeof TransactionEntity>[0]> = {}) {
  return new TransactionEntity({
    id: Math.random().toString(36).slice(2),
    userId: "user-1",
    categoryId: "cat-1",
    creditCardId: null,
    installmentPurchaseId: null,
    installmentNumber: null,
    recurringGroupId: null,
    recurrenceFrequency: null,
    tags: [],
    fundId: null,
    investmentId: null,
    investmentMovementId: null,
    fundContributionId: null,
    creditCardName: null,
    installmentIsPlanned: false,
    title: "Rent",
    description: null,
    amount: 2000,
    date: new Date(Date.UTC(2026, 0, 10)),
    type: TransactionType.EXPENSE,
    status: TransactionStatus.PAID,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });
}

describe("CopyMonthUseCase", () => {
  let useCase: CopyMonthUseCase;
  let repo: jest.Mocked<ITransactionRepository>;

  it("never copies the rows an investment, an aporte or a cofrinho deposit own", async () => {
    repo.findAll
      .mockResolvedValueOnce([
        makeEntity({ title: "Rent" }),
        makeEntity({ title: "Tesouro Selic", investmentId: "inv-1" }),
        makeEntity({ title: "Tesouro Selic", investmentMovementId: "mov-1" }),
        makeEntity({ title: "Viagem", fundContributionId: "fund-child-1" }),
      ])
      .mockResolvedValueOnce([]);

    const result = await useCase.execute("user-1", { fromMonth: "2026-01", toMonth: "2026-02" });

    expect(repo.createMany).toHaveBeenCalledWith([expect.objectContaining({ title: "Rent" })]);
    expect(result).toEqual({ copied: 1, skipped: 3 });
  });

  beforeEach(async () => {
    repo = {
      findAll: jest.fn(),
      findByIdAndUserId: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      deleteByRecurringGroupId: jest.fn(),
      setRecurringGroupId: jest.fn(),
      updateStatusMany: jest.fn(),
      reassignCategory: jest.fn(),
      createMany: jest.fn(),
    } as unknown as jest.Mocked<ITransactionRepository>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [CopyMonthUseCase, { provide: TRANSACTION_REPOSITORY, useValue: repo }],
    }).compile();

    useCase = module.get(CopyMonthUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("copies source transactions into the target month, resetting status to PLANNED", async () => {
    repo.findAll.mockImplementation(async ({ month }) =>
      month === "2026-01"
        ? [makeEntity({ title: "Rent", amount: 2000, status: TransactionStatus.PAID })]
        : [],
    );

    const result = await useCase.execute("user-1", { fromMonth: "2026-01", toMonth: "2026-02" });

    expect(result).toEqual({ copied: 1, skipped: 0 });
    const created = repo.createMany.mock.calls[0]![0];
    expect(created).toHaveLength(1);
    expect(created[0]!.status).toBe(TransactionStatus.PLANNED);
    expect(created[0]!.title).toBe("Rent");
    // Date shifted into Feb 2026, same day-of-month.
    expect(created[0]!.date.toISOString().slice(0, 10)).toBe("2026-02-10");
  });

  it("skips items already present in the destination month (by title+amount+category+type)", async () => {
    repo.findAll.mockImplementation(async ({ month }) => {
      if (month === "2026-01") {
        return [
          makeEntity({ title: "Rent", amount: 2000 }),
          makeEntity({ title: "Gym", amount: 100 }),
        ];
      }
      // Destination already has Rent (e.g. a recurring row already materialized).
      return [makeEntity({ title: "Rent", amount: 2000, date: new Date(Date.UTC(2026, 1, 10)) })];
    });

    const result = await useCase.execute("user-1", { fromMonth: "2026-01", toMonth: "2026-02" });

    expect(result).toEqual({ copied: 1, skipped: 1 });
    const created = repo.createMany.mock.calls[0]![0];
    expect(created.map((c) => c.title)).toEqual(["Gym"]);
  });

  it("clamps the day to the destination month length (Jan 31 -> Feb 28)", async () => {
    repo.findAll.mockImplementation(async ({ month }) =>
      month === "2026-01" ? [makeEntity({ date: new Date(Date.UTC(2026, 0, 31)) })] : [],
    );

    await useCase.execute("user-1", { fromMonth: "2026-01", toMonth: "2026-02" });

    const created = repo.createMany.mock.calls[0]![0];
    expect(created[0]!.date.toISOString().slice(0, 10)).toBe("2026-02-28");
  });

  it("does not call createMany when there is nothing to copy", async () => {
    repo.findAll.mockResolvedValue([]);
    const result = await useCase.execute("user-1", { fromMonth: "2026-01", toMonth: "2026-02" });
    expect(result).toEqual({ copied: 0, skipped: 0 });
    expect(repo.createMany).not.toHaveBeenCalled();
  });
});
