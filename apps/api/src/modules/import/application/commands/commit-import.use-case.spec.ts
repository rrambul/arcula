import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { CommitImportUseCase } from "./commit-import.use-case";
import { CREDIT_CARD_REPOSITORY } from "../../../credit-cards/domain/repositories/credit-card.repository.interface";
import { INSTALLMENT_PURCHASE_REPOSITORY } from "../../../installments/domain/repositories/installment-purchase.repository.interface";
import { TRANSACTION_REPOSITORY } from "../../../transactions/domain/repositories/transaction.repository.interface";
import { UNIT_OF_WORK } from "../../../../infrastructure/unit-of-work/unit-of-work";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";

describe("CommitImportUseCase", () => {
  let useCase: CommitImportUseCase;
  let mockCardRepo: any;
  let mockInstallmentRepo: any;
  let mockTransactionRepo: any;
  let mockUow: { run: jest.Mock };
  let mockOwnedRefs: Record<keyof OwnedRefsService, jest.Mock>;
  const userId = "user-1";

  beforeEach(async () => {
    mockCardRepo = { create: jest.fn().mockResolvedValue({ id: "card-1" }) };
    mockInstallmentRepo = { createMany: jest.fn().mockResolvedValue(undefined) };
    mockTransactionRepo = { createMany: jest.fn().mockResolvedValue(undefined) };
    mockUow = { run: jest.fn((work: () => Promise<unknown>) => work()) };

    mockOwnedRefs = {
      assertCategory: jest.fn().mockResolvedValue(undefined),
      assertCreditCard: jest.fn().mockResolvedValue(undefined),
      assertFund: jest.fn().mockResolvedValue(undefined),
      assertTransaction: jest.fn().mockResolvedValue(undefined),
      assertInstallmentPurchase: jest.fn().mockResolvedValue(undefined),
      assertCategories: jest.fn().mockResolvedValue(undefined),
      assertInvestments: jest.fn().mockResolvedValue(undefined),
      assertFunds: jest.fn().mockResolvedValue(undefined),
      assertTransactions: jest.fn(),
      assertWishlistItems: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommitImportUseCase,
        { provide: CREDIT_CARD_REPOSITORY, useValue: mockCardRepo },
        { provide: INSTALLMENT_PURCHASE_REPOSITORY, useValue: mockInstallmentRepo },
        { provide: TRANSACTION_REPOSITORY, useValue: mockTransactionRepo },
        { provide: UNIT_OF_WORK, useValue: mockUow },
        { provide: OwnedRefsService, useValue: mockOwnedRefs },
      ],
    }).compile();

    useCase = module.get(CommitImportUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  const plainRow = (over: Record<string, unknown> = {}) => ({
    categoryId: "cat-1",
    title: "Coffee",
    description: null,
    amount: 12.5,
    date: new Date("2026-06-10"),
    type: "EXPENSE",
    status: "PAID",
    ...over,
  });

  const installmentRow = (over: Record<string, unknown> = {}) =>
    plainRow({
      title: "NETSHOES",
      amount: 50,
      date: new Date("2026-06-01"),
      status: "PLANNED",
      installmentNumber: 3,
      installmentTotal: 10,
      ...over,
    });

  it("bulk-creates plain rows attached to no card", async () => {
    const result = await useCase.execute(userId, {
      rows: [plainRow(), plainRow({ title: "Lunch" })],
    } as any);

    expect(mockTransactionRepo.createMany).toHaveBeenCalledTimes(1);
    const data = mockTransactionRepo.createMany.mock.calls[0][0];
    expect(data).toHaveLength(2);
    expect(data[0]).toMatchObject({
      userId,
      categoryId: "cat-1",
      creditCardId: null,
      type: "EXPENSE",
      status: "PAID",
    });
    expect(mockInstallmentRepo.createMany).not.toHaveBeenCalled();
    expect(result).toEqual({
      transactionsCreated: 2,
      installmentPurchasesCreated: 0,
      cardCreated: false,
    });
  });

  it("creates a new card and attaches imported rows to it", async () => {
    const result = await useCase.execute(userId, {
      newCard: {
        name: "Nubank",
        brand: "Mastercard",
        creditLimit: 5000,
        closingDay: 20,
        dueDay: 27,
      },
      rows: [plainRow()],
    } as any);

    expect(mockCardRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ userId, name: "Nubank", creditLimit: 5000 }),
    );
    const data = mockTransactionRepo.createMany.mock.calls[0][0];
    expect(data[0].creditCardId).toBe("card-1");
    expect(result.cardCreated).toBe(true);
  });

  it("writes the plans in one query and their parcelas with the plain rows in another", async () => {
    const result = await useCase.execute(userId, {
      creditCardId: "card-9",
      rows: [
        installmentRow(),
        installmentRow({ title: "TV", installmentTotal: 2, installmentNumber: 1 }),
        plainRow(),
      ],
    } as any);

    expect(mockInstallmentRepo.createMany).toHaveBeenCalledTimes(1);
    const purchases = mockInstallmentRepo.createMany.mock.calls[0][0];
    expect(purchases.map((p: any) => p.title)).toEqual(["NETSHOES", "TV"]);
    expect(purchases[0]).toMatchObject({
      userId,
      creditCardId: "card-9",
      totalAmount: 500,
      numInstallments: 10,
    });

    expect(mockTransactionRepo.createMany).toHaveBeenCalledTimes(1);
    const transactions = mockTransactionRepo.createMany.mock.calls[0][0];
    // 10 + 2 parcelas, then the plain row.
    expect(transactions).toHaveLength(13);
    expect(transactions[0].installmentPurchaseId).toBe(purchases[0].id);
    expect(transactions[10].installmentPurchaseId).toBe(purchases[1].id);
    expect(transactions[12].title).toBe("Coffee");

    expect(result).toEqual({
      transactionsCreated: 1,
      installmentPurchasesCreated: 2,
      cardCreated: false,
    });
  });

  it("gives every new plan its own id", async () => {
    await useCase.execute(userId, {
      rows: [installmentRow(), installmentRow({ title: "TV" })],
    } as any);

    const [a, b] = mockInstallmentRepo.createMany.mock.calls[0][0];
    expect(a.id).toEqual(expect.any(String));
    expect(a.id).not.toBe(b.id);
  });

  it("writes the card, the plans and the plain rows in one unit of work", async () => {
    let insideRun = false;
    const writesOutsideRun: string[] = [];
    mockUow.run.mockImplementation(async (work: () => Promise<unknown>) => {
      insideRun = true;
      try {
        return await work();
      } finally {
        insideRun = false;
      }
    });
    const track = (name: string, value?: unknown) =>
      jest.fn(async () => {
        if (!insideRun) writesOutsideRun.push(name);
        return value;
      });
    mockCardRepo.create = track("card", { id: "card-1" });
    mockInstallmentRepo.createMany = track("plans");
    mockTransactionRepo.createMany = track("rows");

    await useCase.execute(userId, {
      newCard: { name: "Nubank", creditLimit: 5000, closingDay: 20, dueDay: 27 },
      rows: [plainRow(), installmentRow({ installmentNumber: 1, installmentTotal: 3 })],
    } as any);

    expect(mockUow.run).toHaveBeenCalledTimes(1);
    expect(writesOutsideRun).toEqual([]);
    expect(mockCardRepo.create).toHaveBeenCalled();
    expect(mockInstallmentRepo.createMany).toHaveBeenCalled();
    expect(mockTransactionRepo.createMany).toHaveBeenCalled();
  });

  describe("ownership of referenced ids", () => {
    it("checks the card once and the distinct category set once", async () => {
      await useCase.execute(userId, {
        creditCardId: "card-9",
        rows: [plainRow(), plainRow({ categoryId: "cat-2" }), plainRow({ categoryId: "cat-1" })],
      } as any);

      expect(mockOwnedRefs.assertCreditCard).toHaveBeenCalledTimes(1);
      expect(mockOwnedRefs.assertCreditCard).toHaveBeenCalledWith(userId, "card-9");
      expect(mockOwnedRefs.assertCategories).toHaveBeenCalledTimes(1);
      expect(mockOwnedRefs.assertCategories).toHaveBeenCalledWith(userId, [
        "cat-1",
        "cat-2",
        "cat-1",
      ]);
    });

    it.each(["assertCreditCard", "assertCategories"] as const)(
      "propagates a rejected %s and writes nothing",
      async (method) => {
        mockOwnedRefs[method].mockRejectedValueOnce(new NotFoundException("nope"));
        await expect(
          useCase.execute(userId, {
            creditCardId: "card-x",
            newCard: { name: "N", creditLimit: 1, closingDay: 1, dueDay: 2 },
            rows: [plainRow(), plainRow({ installmentNumber: 1, installmentTotal: 3 })],
          } as any),
        ).rejects.toThrow(NotFoundException);
        expect(mockUow.run).not.toHaveBeenCalled();
        expect(mockCardRepo.create).not.toHaveBeenCalled();
        expect(mockInstallmentRepo.createMany).not.toHaveBeenCalled();
        expect(mockTransactionRepo.createMany).not.toHaveBeenCalled();
      },
    );
  });
});
