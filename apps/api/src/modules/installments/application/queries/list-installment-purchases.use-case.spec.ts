import { Test, TestingModule } from "@nestjs/testing";
import { ListInstallmentPurchasesUseCase } from "./list-installment-purchases.use-case";
import {
  INSTALLMENT_PURCHASE_REPOSITORY,
  type IInstallmentPurchaseRepository,
  type InstallmentPurchaseWithTransactions,
} from "../../domain/repositories/installment-purchase.repository.interface";
import {
  InstallmentPurchaseEntity,
  type InstallmentPurchaseProps,
} from "../../domain/entities/installment-purchase.entity";
import type { InstallmentTransactionSummary } from "../../domain/repositories/installment-transaction.repository.interface";
import { TransactionStatus } from "@arcula/shared-types";

describe("ListInstallmentPurchasesUseCase", () => {
  let useCase: ListInstallmentPurchasesUseCase;
  let mockRepository: jest.Mocked<IInstallmentPurchaseRepository>;

  const userId = "user-inst-1";

  /** A purchase as the repository hands it back: entity plus its parcelas. */
  const withTransactions = (
    props: Omit<InstallmentPurchaseProps, "userId">,
    transactions: InstallmentTransactionSummary[],
  ): InstallmentPurchaseWithTransactions => ({
    purchase: new InstallmentPurchaseEntity({ ...props, userId }),
    transactions,
  });

  beforeEach(async () => {
    mockRepository = {
      findAllByUserId: jest.fn(),
      findAllWithTransactions: jest.fn(),
      createMany: jest.fn(),
      updateIfPlanned: jest.fn(),
      findByIdAndUserId: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ListInstallmentPurchasesUseCase,
        { provide: INSTALLMENT_PURCHASE_REPOSITORY, useValue: mockRepository },
      ],
    }).compile();

    useCase = module.get<ListInstallmentPurchasesUseCase>(ListInstallmentPurchasesUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("should return empty array when no purchases exist", async () => {
    mockRepository.findAllWithTransactions.mockResolvedValue([]);

    const result = await useCase.execute(userId);

    expect(result).toEqual([]);
    expect(mockRepository.findAllWithTransactions).toHaveBeenCalledWith(userId);
  });

  it("should return purchases with transactions", async () => {
    mockRepository.findAllWithTransactions.mockResolvedValue([
      withTransactions(
        {
          id: "purchase-1",
          creditCardId: "card-1",
          fundId: null,
          title: "Laptop",
          description: "Work laptop",
          totalAmount: 3000,
          numInstallments: 3,
          firstInstallmentDate: new Date("2026-04-01"),
          isPlanned: false,
          createdAt: new Date("2026-03-15"),
          updatedAt: new Date("2026-03-15"),
        },
        [
          {
            id: "tx-1",
            installmentNumber: 1,
            amount: 1000,
            date: new Date("2026-04-01"),
            status: TransactionStatus.PAID,
            title: "Laptop (1/3)",
          },
          {
            id: "tx-2",
            installmentNumber: 2,
            amount: 1000,
            date: new Date("2026-05-01"),
            status: TransactionStatus.PLANNED,
            title: "Laptop (2/3)",
          },
          {
            id: "tx-3",
            installmentNumber: 3,
            amount: 1000,
            date: new Date("2026-06-01"),
            status: TransactionStatus.PLANNED,
            title: "Laptop (3/3)",
          },
        ],
      ),
    ]);

    const result = await useCase.execute(userId);

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      id: "purchase-1",
      title: "Laptop",
      totalAmount: 3000,
      numInstallments: 3,
    });
  });

  it("should return the same fields as before the repository read model", async () => {
    const createdAt = new Date("2026-03-15");
    mockRepository.findAllWithTransactions.mockResolvedValue([
      withTransactions(
        {
          id: "purchase-1",
          creditCardId: "card-1",
          fundId: "fund-1",
          title: "Laptop",
          description: "Work laptop",
          totalAmount: 1000,
          numInstallments: 1,
          firstInstallmentDate: new Date("2026-04-01"),
          isPlanned: true,
          createdAt,
          updatedAt: createdAt,
        },
        [
          {
            id: "tx-1",
            installmentNumber: 1,
            amount: 1000,
            date: new Date("2026-04-01"),
            status: TransactionStatus.PLANNED,
            title: "Laptop (1/1)",
          },
        ],
      ),
    ]);

    const result = await useCase.execute(userId);

    expect(result).toEqual([
      {
        id: "purchase-1",
        userId,
        creditCardId: "card-1",
        fundId: "fund-1",
        title: "Laptop",
        description: "Work laptop",
        totalAmount: 1000,
        numInstallments: 1,
        firstInstallmentDate: new Date("2026-04-01"),
        isPlanned: true,
        createdAt,
        updatedAt: createdAt,
        transactions: [
          {
            id: "tx-1",
            installmentNumber: 1,
            amount: 1000,
            date: new Date("2026-04-01"),
            status: TransactionStatus.PLANNED,
            title: "Laptop (1/1)",
          },
        ],
        paidCount: 0,
      },
    ]);
  });

  it("should convert Decimal amounts to numbers", async () => {
    // The repository maps Decimal to number (see its spec); the use case passes
    // the numbers through untouched.
    mockRepository.findAllWithTransactions.mockResolvedValue([
      withTransactions(
        {
          id: "purchase-1",
          creditCardId: null,
          fundId: null,
          title: "Phone",
          description: null,
          totalAmount: 1200,
          numInstallments: 2,
          firstInstallmentDate: new Date("2026-04-01"),
          isPlanned: false,
          createdAt: new Date("2026-03-20"),
          updatedAt: new Date("2026-03-20"),
        },
        [
          {
            id: "tx-1",
            installmentNumber: 1,
            amount: 600,
            date: new Date("2026-04-01"),
            status: TransactionStatus.PAID,
            title: "Phone (1/2)",
          },
          {
            id: "tx-2",
            installmentNumber: 2,
            amount: 600,
            date: new Date("2026-05-01"),
            status: TransactionStatus.PLANNED,
            title: "Phone (2/2)",
          },
        ],
      ),
    ]);

    const result = await useCase.execute(userId);

    expect(result[0]?.totalAmount).toBe(1200);
    expect(result[0]?.transactions[0]?.amount).toBe(600);
    expect(result[0]?.transactions[1]?.amount).toBe(600);
  });

  it("should calculate paid count correctly", async () => {
    mockRepository.findAllWithTransactions.mockResolvedValue([
      withTransactions(
        {
          id: "purchase-1",
          creditCardId: null,
          fundId: null,
          title: "Furniture",
          description: null,
          totalAmount: 5000,
          numInstallments: 5,
          firstInstallmentDate: new Date("2026-01-01"),
          isPlanned: false,
          createdAt: new Date("2025-12-15"),
          updatedAt: new Date("2025-12-15"),
        },
        [
          {
            id: "tx-1",
            installmentNumber: 1,
            amount: 1000,
            date: new Date("2026-01-01"),
            status: TransactionStatus.PAID,
            title: "Furniture (1/5)",
          },
          {
            id: "tx-2",
            installmentNumber: 2,
            amount: 1000,
            date: new Date("2026-02-01"),
            status: TransactionStatus.PAID,
            title: "Furniture (2/5)",
          },
          {
            id: "tx-3",
            installmentNumber: 3,
            amount: 1000,
            date: new Date("2026-03-01"),
            status: TransactionStatus.PAID,
            title: "Furniture (3/5)",
          },
          {
            id: "tx-4",
            installmentNumber: 4,
            amount: 1000,
            date: new Date("2026-04-01"),
            status: TransactionStatus.PLANNED,
            title: "Furniture (4/5)",
          },
          {
            id: "tx-5",
            installmentNumber: 5,
            amount: 1000,
            date: new Date("2026-05-01"),
            status: TransactionStatus.PLANNED,
            title: "Furniture (5/5)",
          },
        ],
      ),
    ]);

    const result = await useCase.execute(userId);

    expect(result[0]?.paidCount).toBe(3);
  });

  it("should order purchases by createdAt desc", async () => {
    // Ordering is the repository's job (newest first); the use case keeps it.
    mockRepository.findAllWithTransactions.mockResolvedValue([
      withTransactions(
        {
          id: "purchase-2",
          creditCardId: null,
          fundId: null,
          title: "Recent",
          description: null,
          totalAmount: 100,
          numInstallments: 1,
          firstInstallmentDate: new Date("2026-04-01"),
          isPlanned: false,
          createdAt: new Date("2026-04-01"),
          updatedAt: new Date("2026-04-01"),
        },
        [],
      ),
      withTransactions(
        {
          id: "purchase-1",
          creditCardId: null,
          fundId: null,
          title: "Older",
          description: null,
          totalAmount: 200,
          numInstallments: 1,
          firstInstallmentDate: new Date("2026-03-01"),
          isPlanned: false,
          createdAt: new Date("2026-03-01"),
          updatedAt: new Date("2026-03-01"),
        },
        [],
      ),
    ]);

    const result = await useCase.execute(userId);

    expect(result).toHaveLength(2);
    expect(result.map((p) => p.id)).toEqual(["purchase-2", "purchase-1"]);
  });

  it("should include all transaction fields in response", async () => {
    mockRepository.findAllWithTransactions.mockResolvedValue([
      withTransactions(
        {
          id: "purchase-1",
          creditCardId: "card-1",
          fundId: null,
          title: "Test",
          description: "Test purchase",
          totalAmount: 300,
          numInstallments: 1,
          firstInstallmentDate: new Date("2026-04-01"),
          isPlanned: false,
          createdAt: new Date("2026-03-15"),
          updatedAt: new Date("2026-03-15"),
        },
        [
          {
            id: "tx-1",
            installmentNumber: 1,
            amount: 300,
            date: new Date("2026-04-01"),
            status: TransactionStatus.PLANNED,
            title: "Test (1/1)",
          },
        ],
      ),
    ]);

    const result = await useCase.execute(userId);

    const transaction = result[0]?.transactions[0];
    expect(transaction).toMatchObject({
      id: "tx-1",
      installmentNumber: 1,
      amount: 300,
      date: expect.any(Date),
      status: TransactionStatus.PLANNED,
      title: "Test (1/1)",
    });
  });
});
