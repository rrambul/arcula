import { Test, TestingModule } from "@nestjs/testing";
import { GetTrendSummaryUseCase } from "./get-trend-summary.use-case";
import { TREND_SUMMARY_DAO, type ITrendSummaryDao } from "../daos/trend-summary.dao.interface";
import { TransactionType, TransactionStatus } from "@arcula/shared-types";

describe("GetTrendSummaryUseCase", () => {
  let useCase: GetTrendSummaryUseCase;
  let dao: jest.Mocked<ITrendSummaryDao>;

  const userId = "user-trend-1";

  /** A date-only value (UTC midnight) in the current month, the trend's first slot. */
  const d = () => {
    const now = new Date();
    return new Date(Date.UTC(now.getFullYear(), now.getMonth(), 15));
  };

  beforeEach(async () => {
    dao = {
      listUnlinkedTransactions: jest.fn().mockResolvedValue([]),
      listInvestmentsStarted: jest.fn().mockResolvedValue([]),
      listAportes: jest.fn().mockResolvedValue([]),
      listLinkedTransactions: jest.fn().mockResolvedValue([]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [GetTrendSummaryUseCase, { provide: TREND_SUMMARY_DAO, useValue: dao }],
    }).compile();

    useCase = module.get<GetTrendSummaryUseCase>(GetTrendSummaryUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("should return trend data for 6 months by default, reading each table once", async () => {
    const result = await useCase.execute(userId);

    expect(result).toHaveLength(6);
    expect(dao.listUnlinkedTransactions).toHaveBeenCalledTimes(1);
    expect(dao.listInvestmentsStarted).toHaveBeenCalledTimes(1);
    expect(dao.listAportes).toHaveBeenCalledTimes(1);
    expect(dao.listLinkedTransactions).toHaveBeenCalledTimes(1);
  });

  it("buckets the linked transactions into each month's movedToSavings", async () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 11, 10, 12));
    try {
      dao.listLinkedTransactions.mockResolvedValueOnce([
        { date: new Date("2026-12-05T00:00:00.000Z"), type: TransactionType.EXPENSE, amount: 5000 },
        { date: new Date("2027-01-01T00:00:00.000Z"), type: TransactionType.EXPENSE, amount: 300 },
        {
          date: new Date("2027-01-20T00:00:00.000Z"),
          type: TransactionType.RECEIVABLE,
          amount: 100,
        },
      ]);

      const [dec, jan] = await useCase.execute(userId, 2);

      expect(dec).toMatchObject({ month: "2026-12", movedToSavings: 5000 });
      expect(jan).toMatchObject({ month: "2027-01", movedToSavings: 200 });
    } finally {
      jest.useRealTimers();
    }
  });

  it("should return correct number of months when specified", async () => {
    const result = await useCase.execute(userId, 3);

    expect(result).toHaveLength(3);
    expect(dao.listUnlinkedTransactions).toHaveBeenCalledTimes(1);
  });

  it("reads nothing for an empty trend", async () => {
    await expect(useCase.execute(userId, 0)).resolves.toEqual([]);
    expect(dao.listUnlinkedTransactions).not.toHaveBeenCalled();
  });

  it("buckets each row into the month of its date", async () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 6, 10, 12));

    try {
      dao.listUnlinkedTransactions.mockResolvedValueOnce([
        // The 1st and the last day of a month stay in it (UTC midnight dates).
        {
          date: new Date("2026-07-01T00:00:00.000Z"),
          type: TransactionType.EXPENSE,
          amount: 10,
          status: TransactionStatus.PAID,
        },
        {
          date: new Date("2026-07-31T00:00:00.000Z"),
          type: TransactionType.EXPENSE,
          amount: 20,
          status: TransactionStatus.PAID,
        },
        {
          date: new Date("2026-08-01T00:00:00.000Z"),
          type: TransactionType.RECEIVABLE,
          amount: 300,
          status: TransactionStatus.RECEIVED,
        },
        // Outside every slot: ignored.
        {
          date: new Date("2026-06-30T00:00:00.000Z"),
          type: TransactionType.EXPENSE,
          amount: 999,
          status: TransactionStatus.PAID,
        },
      ]);
      dao.listInvestmentsStarted.mockResolvedValueOnce([
        { date: new Date("2026-08-05T00:00:00.000Z"), amount: 500, isPlanned: false },
      ]);
      dao.listAportes.mockResolvedValueOnce([
        { date: new Date("2026-07-20T00:00:00.000Z"), amount: 40, isPlanned: true },
      ]);

      const [july, august] = await useCase.execute(userId, 2);

      expect(july).toMatchObject({
        month: "2026-07",
        totalExpenses: 30,
        realizedExpenses: 30,
        totalIncome: 0,
        totalInvestments: 0,
        plannedInvestments: 40,
      });
      expect(august).toMatchObject({
        month: "2026-08",
        totalExpenses: 0,
        totalIncome: 300,
        realizedIncome: 300,
        totalInvestments: 500,
        plannedInvestments: 0,
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it("should calculate totals correctly for each month", async () => {
    dao.listUnlinkedTransactions.mockResolvedValueOnce([
      { date: d(), type: TransactionType.EXPENSE, amount: 100, status: TransactionStatus.PAID },
      { date: d(), type: TransactionType.EXPENSE, amount: 50.5, status: TransactionStatus.PLANNED },
      {
        date: d(),
        type: TransactionType.RECEIVABLE,
        amount: 2000,
        status: TransactionStatus.RECEIVED,
      },
    ]);
    dao.listInvestmentsStarted.mockResolvedValueOnce([
      { date: d(), amount: 500, isPlanned: false },
      { date: d(), amount: 300, isPlanned: false },
    ]);

    const result = await useCase.execute(userId, 1);

    expect(result).toHaveLength(1);
    const firstMonth = result[0]!;

    expect(firstMonth.totalExpenses).toBe(150.5);
    expect(firstMonth.totalIncome).toBe(2000);
    expect(firstMonth.totalInvestments).toBe(800);
    expect(firstMonth.balance).toBe(1849.5);
  });

  it("counts aportes and planned investments applied in the month", async () => {
    dao.listInvestmentsStarted.mockResolvedValueOnce([
      { date: d(), amount: 1000, isPlanned: false }, // active position started this month
      { date: d(), amount: 400, isPlanned: true }, // planned position
    ]);
    dao.listAportes.mockResolvedValueOnce([
      { date: d(), amount: 250, isPlanned: false }, // realized aporte
      { date: d(), amount: 100, isPlanned: true }, // planned aporte
    ]);

    const result = await useCase.execute(userId, 1);
    const m = result[0]!;

    expect(m.totalInvestments).toBe(1250); // 1000 active + 250 realized aporte
    expect(m.plannedInvestments).toBe(500); // 400 planned + 100 planned aporte
  });

  it("should calculate planned vs realized correctly", async () => {
    dao.listUnlinkedTransactions.mockResolvedValueOnce([
      { date: d(), type: TransactionType.EXPENSE, amount: 100, status: TransactionStatus.PAID },
      { date: d(), type: TransactionType.EXPENSE, amount: 50, status: TransactionStatus.PLANNED },
      {
        date: d(),
        type: TransactionType.RECEIVABLE,
        amount: 1000,
        status: TransactionStatus.RECEIVED,
      },
      {
        date: d(),
        type: TransactionType.RECEIVABLE,
        amount: 500,
        status: TransactionStatus.PLANNED,
      },
    ]);

    const result = await useCase.execute(userId, 1);

    const firstMonth = result[0]!;
    expect(firstMonth.plannedExpenses).toBe(50);
    expect(firstMonth.realizedExpenses).toBe(100);
    expect(firstMonth.plannedIncome).toBe(500);
    expect(firstMonth.realizedIncome).toBe(1000);
  });

  it("should count PLANNED income in plannedIncome", async () => {
    dao.listUnlinkedTransactions.mockResolvedValueOnce([
      {
        date: d(),
        type: TransactionType.RECEIVABLE,
        amount: 500,
        status: TransactionStatus.PLANNED,
      },
    ]);

    const result = await useCase.execute(userId, 1);

    const firstMonth = result[0]!;
    expect(firstMonth.totalIncome).toBe(500);
    expect(firstMonth.plannedIncome).toBe(500);
    expect(firstMonth.realizedIncome).toBe(0);
  });

  it("should not count OVERDUE income in planned or realized", async () => {
    dao.listUnlinkedTransactions.mockResolvedValueOnce([
      {
        date: d(),
        type: TransactionType.RECEIVABLE,
        amount: 300,
        status: TransactionStatus.OVERDUE,
      },
    ]);

    const result = await useCase.execute(userId, 1);

    const firstMonth = result[0]!;
    expect(firstMonth.totalIncome).toBe(300);
    expect(firstMonth.plannedIncome).toBe(0);
    expect(firstMonth.realizedIncome).toBe(0);
  });

  it("should not count OVERDUE expense in planned or realized", async () => {
    dao.listUnlinkedTransactions.mockResolvedValueOnce([
      { date: d(), type: TransactionType.EXPENSE, amount: 200, status: TransactionStatus.OVERDUE },
    ]);

    const result = await useCase.execute(userId, 1);

    const firstMonth = result[0]!;
    expect(firstMonth.totalExpenses).toBe(200);
    expect(firstMonth.plannedExpenses).toBe(0);
    expect(firstMonth.realizedExpenses).toBe(0);
  });

  it("should handle empty results", async () => {
    const result = await useCase.execute(userId, 2);

    expect(result).toHaveLength(2);
    result.forEach((month) => {
      expect(month.totalExpenses).toBe(0);
      expect(month.totalIncome).toBe(0);
      expect(month.totalInvestments).toBe(0);
      expect(month.plannedInvestments).toBe(0);
      expect(month.balance).toBe(0);
      expect(month.plannedExpenses).toBe(0);
      expect(month.realizedExpenses).toBe(0);
      expect(month.plannedIncome).toBe(0);
      expect(month.realizedIncome).toBe(0);
    });
  });

  it("should format month strings correctly", async () => {
    const result = await useCase.execute(userId, 2);

    expect(result).toHaveLength(2);
    result.forEach((month) => {
      expect(month.month).toMatch(/^\d{4}-\d{2}$/);
    });
  });

  it("walks consecutive months when today is past the end of a short month", async () => {
    // Jul 29 + 7 months lands on a non-existent Feb 29, which rolls into March:
    // February used to be skipped and March emitted twice.
    jest.useFakeTimers().setSystemTime(new Date(2026, 6, 29, 12));

    try {
      const result = await useCase.execute(userId, 12);

      expect(result.map((m) => m.month)).toEqual([
        "2026-07",
        "2026-08",
        "2026-09",
        "2026-10",
        "2026-11",
        "2026-12",
        "2027-01",
        "2027-02",
        "2027-03",
        "2027-04",
        "2027-05",
        "2027-06",
      ]);
    } finally {
      jest.useRealTimers();
    }
  });

  it("asks the DAO for the full range of the months it labels", async () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 6, 31, 23));

    try {
      await useCase.execute(userId, 2);

      const range = dao.listUnlinkedTransactions.mock.calls[0]![1];
      expect(range.start.toISOString()).toBe("2026-07-01T00:00:00.000Z");
      expect(range.end.toISOString()).toBe("2026-08-31T23:59:59.999Z");
      // The three reads share one window.
      expect(dao.listInvestmentsStarted).toHaveBeenCalledWith(userId, range);
      expect(dao.listAportes).toHaveBeenCalledWith(userId, range);
    } finally {
      jest.useRealTimers();
    }
  });

  it("should round monetary values to 2 decimal places", async () => {
    dao.listUnlinkedTransactions.mockResolvedValueOnce([
      { date: d(), type: TransactionType.EXPENSE, amount: 33.333, status: TransactionStatus.PAID },
      {
        date: d(),
        type: TransactionType.RECEIVABLE,
        amount: 99.999,
        status: TransactionStatus.RECEIVED,
      },
    ]);
    dao.listInvestmentsStarted.mockResolvedValueOnce([
      { date: d(), amount: 55.555, isPlanned: false },
    ]);

    const result = await useCase.execute(userId, 1);

    const firstMonth = result[0]!;
    expect(firstMonth.totalExpenses).toBe(33.33);
    expect(firstMonth.totalIncome).toBe(100);
    expect(firstMonth.totalInvestments).toBe(55.56);
    expect(firstMonth.balance).toBe(66.67);
  });
});
