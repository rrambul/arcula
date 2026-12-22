import { Test, TestingModule } from "@nestjs/testing";
import { GetIncomeCommitmentUseCase } from "./get-income-commitment.use-case";
import {
  INCOME_COMMITMENT_DAO,
  type CommitmentTransactionRow,
  type IIncomeCommitmentDao,
} from "../daos/income-commitment.dao.interface";

describe("GetIncomeCommitmentUseCase", () => {
  let useCase: GetIncomeCommitmentUseCase;
  let dao: jest.Mocked<IIncomeCommitmentDao>;
  const userId = "user-1";

  /** A date-only value (UTC midnight) in the given month. */
  const on = (month: string) => new Date(`${month}-10T00:00:00.000Z`);

  const rcv = (amount: number, month = "2026-06"): CommitmentTransactionRow => ({
    date: on(month),
    type: "RECEIVABLE",
    amount,
    installmentPurchaseId: null,
    recurringGroupId: null,
  });
  const installment = (
    amount: number,
    ip: string,
    month = "2026-06",
  ): CommitmentTransactionRow => ({
    date: on(month),
    type: "EXPENSE",
    amount,
    installmentPurchaseId: ip,
    recurringGroupId: null,
  });
  const recurring = (amount: number, rg: string, month = "2026-06"): CommitmentTransactionRow => ({
    date: on(month),
    type: "EXPENSE",
    amount,
    installmentPurchaseId: null,
    recurringGroupId: rg,
  });

  beforeEach(async () => {
    dao = {
      listTransactions: jest.fn().mockResolvedValue([]),
      listInstallmentBreakdown: jest.fn().mockResolvedValue([]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [GetIncomeCommitmentUseCase, { provide: INCOME_COMMITMENT_DAO, useValue: dao }],
    }).compile();

    useCase = module.get(GetIncomeCommitmentUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("computes committed vs free income per month and the horizon totals", async () => {
    dao.listTransactions.mockResolvedValueOnce([
      rcv(5000),
      installment(1000, "ip1"),
      recurring(1500, "rg1"),
      rcv(5000, "2026-07"),
      installment(1000, "ip1", "2026-07"),
    ]);
    dao.listInstallmentBreakdown.mockResolvedValue([
      { installmentPurchaseId: "ip1", title: "iPhone", count: 2, total: 2000 },
    ]);

    const result = await useCase.execute(userId, "2026-06", 2);

    expect(result.months).toHaveLength(2);
    expect(result.months[0]).toMatchObject({
      month: "2026-06",
      expectedIncome: 5000,
      installmentCommitted: 1000,
      recurringCommitted: 1500,
      committed: 2500,
      free: 2500,
      committedPct: 50,
    });
    expect(result.months[1]).toMatchObject({
      month: "2026-07",
      expectedIncome: 5000,
      committed: 1000,
      free: 4000,
      committedPct: 20,
    });
    expect(result.totalExpectedIncome).toBe(10000);
    expect(result.totalInstallmentCommitted).toBe(2000);
    expect(result.totalRecurringCommitted).toBe(1500);
    expect(result.totalCommitted).toBe(3500);
    expect(result.committedWithIncome).toBe(3500);
    expect(result.averageCommittedPct).toBe(35);
    expect(result.monthsWithoutIncome).toEqual([]);
    expect(result.installments).toEqual([
      {
        installmentPurchaseId: "ip1",
        title: "iPhone",
        remainingInstallments: 2,
        totalInHorizon: 2000,
      },
    ]);
  });

  it("returns a null commitment percentage when no income is expected", async () => {
    dao.listTransactions.mockResolvedValueOnce([installment(1000, "ip1")]);

    const result = await useCase.execute(userId, "2026-06", 1);

    expect(result.months[0]!.committedPct).toBeNull();
    expect(result.months[0]!.free).toBe(-1000);
    expect(result.averageCommittedPct).toBeNull();
    expect(result.committedWithIncome).toBe(0);
    expect(result.monthsWithoutIncome).toEqual(["2026-06"]);
    expect(result.installments).toEqual([]);
  });

  it("leaves the months with no income out of the average instead of counting them as fully committed", async () => {
    // One month of salary, then rent and a parcela every month: the old average
    // put six months of bills against one salary.
    dao.listTransactions.mockResolvedValueOnce([
      rcv(5000, "2026-06"),
      recurring(1500, "rg-rent", "2026-06"),
      installment(500, "ip1", "2026-06"),
      recurring(1500, "rg-rent", "2026-07"),
      installment(500, "ip1", "2026-07"),
      recurring(1500, "rg-rent", "2026-08"),
    ]);

    const result = await useCase.execute(userId, "2026-06", 3);

    expect(result.totalCommitted).toBe(5500);
    expect(result.committedWithIncome).toBe(2000);
    expect(result.averageCommittedPct).toBe(40);
    expect(result.monthsWithoutIncome).toEqual(["2026-07", "2026-08"]);
    expect(result.months.map((m) => m.committedPct)).toEqual([40, null, null]);
  });

  it("ranks the driving purchases biggest first, whatever order the group-by returned", async () => {
    dao.listInstallmentBreakdown.mockResolvedValue([
      { installmentPurchaseId: "ip-sofa", title: "Sofa", count: 3, total: 900 },
      { installmentPurchaseId: "ip-car", title: "Car", count: 6, total: 2400 },
      { installmentPurchaseId: "ip-tv", title: "TV", count: 2, total: 1500 },
    ]);

    const result = await useCase.execute(userId, "2026-06", 2);

    expect(result.installments).toEqual([
      {
        installmentPurchaseId: "ip-car",
        title: "Car",
        remainingInstallments: 6,
        totalInHorizon: 2400,
      },
      {
        installmentPurchaseId: "ip-tv",
        title: "TV",
        remainingInstallments: 2,
        totalInHorizon: 1500,
      },
      {
        installmentPurchaseId: "ip-sofa",
        title: "Sofa",
        remainingInstallments: 3,
        totalInHorizon: 900,
      },
    ]);
    // the breakdown covers the whole horizon, not just the first month
    expect(dao.listInstallmentBreakdown).toHaveBeenCalledWith(userId, {
      start: new Date("2026-06-01T00:00:00.000Z"),
      end: new Date("2026-07-31T23:59:59.999Z"),
    });
  });

  it("still lists a purchase whose title could not be resolved", async () => {
    dao.listInstallmentBreakdown.mockResolvedValue([
      { installmentPurchaseId: "ip-gone", title: null, count: 1, total: 300 },
      { installmentPurchaseId: "ip-tv", title: "TV", count: 2, total: 1500 },
    ]);

    const result = await useCase.execute(userId, "2026-06", 1);

    expect(result.installments.map((i) => i.title)).toEqual(["TV", "—"]);
    expect(result.installments[1]!.totalInHorizon).toBe(300);
  });

  it("defaults to a 6-month horizon", async () => {
    const result = await useCase.execute(userId, "2026-06");
    expect(result.months).toHaveLength(6);
    expect(result.months.map((m) => m.month)).toEqual([
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
    ]);
    // one read over the whole horizon
    expect(dao.listTransactions).toHaveBeenCalledTimes(1);
    expect(dao.listTransactions).toHaveBeenCalledWith(userId, {
      start: new Date("2026-06-01T00:00:00.000Z"),
      end: new Date("2026-11-30T23:59:59.999Z"),
    });
  });

  it("buckets each transaction into the month of its date, the 1st and the last day included", async () => {
    dao.listTransactions.mockResolvedValueOnce([
      { ...rcv(1000), date: new Date("2026-06-01T00:00:00.000Z") },
      { ...rcv(2000), date: new Date("2026-06-30T00:00:00.000Z") },
      { ...recurring(300, "rg1"), date: new Date("2026-07-01T00:00:00.000Z") },
      // outside the horizon: ignored
      { ...rcv(9999), date: new Date("2026-05-31T00:00:00.000Z") },
    ]);

    const result = await useCase.execute(userId, "2026-06", 2);

    expect(result.months[0]).toMatchObject({
      month: "2026-06",
      expectedIncome: 3000,
      committed: 0,
    });
    expect(result.months[1]).toMatchObject({
      month: "2026-07",
      expectedIncome: 0,
      recurringCommitted: 300,
    });
    expect(result.totalExpectedIncome).toBe(3000);
  });

  it("asks for the purchase breakdown without waiting for the month rows", async () => {
    let releaseTransactions!: (rows: CommitmentTransactionRow[]) => void;
    dao.listTransactions.mockReturnValueOnce(
      new Promise((resolve) => {
        releaseTransactions = resolve;
      }),
    );

    const pending = useCase.execute(userId, "2026-06", 1);
    await Promise.resolve();

    expect(dao.listInstallmentBreakdown).toHaveBeenCalledTimes(1);
    releaseTransactions([]);
    await expect(pending).resolves.toMatchObject({ months: [{ month: "2026-06" }] });
  });
});
