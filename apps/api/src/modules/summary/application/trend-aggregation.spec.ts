import { tallyTrendMonth } from "./trend-aggregation";

describe("tallyTrendMonth", () => {
  const date = new Date("2026-07-15T00:00:00.000Z");

  it("splits income and expenses by status and investments by planned flag", () => {
    expect(
      tallyTrendMonth("2026-07", {
        transactions: [
          { date, type: "RECEIVABLE", amount: 1000, status: "RECEIVED" },
          { date, type: "RECEIVABLE", amount: 200, status: "PLANNED" },
          { date, type: "RECEIVABLE", amount: 50, status: "OVERDUE" },
          { date, type: "EXPENSE", amount: 300, status: "PAID" },
          { date, type: "EXPENSE", amount: 100, status: "PLANNED" },
          { date, type: "EXPENSE", amount: 25, status: "OVERDUE" },
        ],
        investments: [
          { date, amount: 500, isPlanned: false },
          { date, amount: 80, isPlanned: true },
        ],
        aportes: [
          { date, amount: 70, isPlanned: false },
          { date, amount: 20, isPlanned: true },
        ],
      }),
    ).toEqual({
      month: "2026-07",
      totalIncome: 1250,
      totalExpenses: 425,
      totalInvestments: 570,
      plannedInvestments: 100,
      balance: 825,
      plannedExpenses: 100,
      realizedExpenses: 300,
      plannedIncome: 200,
      realizedIncome: 1000,
      movedToSavings: 0,
    });
  });

  it("nets what the linked transactions moved out of the account: deposits out, resgates back", () => {
    const result = tallyTrendMonth("2026-12", {
      transactions: [
        { date, type: "RECEIVABLE", amount: 10000, status: "PLANNED" },
        { date, type: "EXPENSE", amount: 5050.77, status: "PLANNED" },
      ],
      investments: [],
      aportes: [],
      linked: [
        // An investment's opening amount and a goal deposit leave the account...
        { date, type: "EXPENSE", amount: 5000 },
        { date, type: "EXPENSE", amount: 1620 },
        // ...a resgate brings money back.
        { date, type: "RECEIVABLE", amount: 500 },
      ],
    });

    expect(result.movedToSavings).toBe(6120);
    // The balance leaves the linked rows out; less what they moved, it is the
    // monthly summary's balance (income − every expense, linked ones included).
    expect(result.balance).toBe(4949.23);
    expect(Math.round((result.balance - result.movedToSavings) * 100) / 100).toBe(-1170.77);
  });

  it("rounds every figure to cents", () => {
    const result = tallyTrendMonth("2026-07", {
      transactions: [
        { date, type: "EXPENSE", amount: 33.333, status: "PAID" },
        { date, type: "RECEIVABLE", amount: 99.999, status: "RECEIVED" },
      ],
      investments: [{ date, amount: 55.555, isPlanned: false }],
      aportes: [],
    });

    expect(result.totalExpenses).toBe(33.33);
    expect(result.totalIncome).toBe(100);
    expect(result.totalInvestments).toBe(55.56);
    expect(result.balance).toBe(66.67);
  });
});
