import { normaliseIncomeShare } from "./budget-group-income-share";

describe("normaliseIncomeShare", () => {
  it("keeps both fields on an INVESTMENTS group", () => {
    expect(normaliseIncomeShare("INVESTMENTS", { incomePct: 20, stretchTarget: 2000 })).toEqual({
      incomePct: 20,
      stretchTarget: 2000,
    });
  });

  it("defaults missing fields to null on an INVESTMENTS group", () => {
    expect(normaliseIncomeShare("INVESTMENTS", {})).toEqual({
      incomePct: null,
      stretchTarget: null,
    });
    expect(normaliseIncomeShare("INVESTMENTS", { incomePct: 10 })).toEqual({
      incomePct: 10,
      stretchTarget: null,
    });
  });

  it.each(["CATEGORIES", "FUND_DEPOSITS"])("stores both as null on a %s group", (source) => {
    expect(normaliseIncomeShare(source, { incomePct: 20, stretchTarget: 2000 })).toEqual({
      incomePct: null,
      stretchTarget: null,
    });
  });
});
