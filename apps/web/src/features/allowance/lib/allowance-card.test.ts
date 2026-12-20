import { describe, it, expect } from "vitest";
import { makeAllowance } from "@/test-utils";
import {
  allowanceCardModel,
  allowanceTone,
  endDayOptions,
  paceCopy,
  progressPct,
} from "./allowance-card";
import { MONTH_END, paceWindow } from "./use-pace-end-day";

describe("progressPct", () => {
  it("is a whole percentage of the target, capped at 100", () => {
    expect(progressPct(2500, 5000)).toBe(50);
    expect(progressPct(333, 1000)).toBe(33);
    expect(progressPct(6000, 5000)).toBe(100);
  });

  it("is 0 without a target", () => {
    expect(progressPct(100, 0)).toBe(0);
  });
});

describe("allowanceTone", () => {
  it("is red when overspent, whatever the percentage", () => {
    expect(allowanceTone(-1, 10)).toBe("overspent");
  });

  it("is amber from 80% spent", () => {
    expect(allowanceTone(100, 80)).toBe("tight");
    expect(allowanceTone(100, 79.9)).toBe("ok");
  });

  it("is green with no percentage yet", () => {
    expect(allowanceTone(100, null)).toBe("ok");
  });
});

describe("allowanceCardModel", () => {
  // September has 30 days; 12 remaining means today is the 19th.
  const month = "2026-09";

  it("derives the commitment and stretch progress from the allowance", () => {
    const model = allowanceCardModel(
      makeAllowance({
        investmentFloor: 5000,
        invested: 2500,
        stretchTarget: 2000,
        stretchInvested: 500,
      }),
      month,
      MONTH_END,
    );
    expect(model).toMatchObject({
      commitmentPct: 50,
      hasStretch: true,
      stretchDone: false,
      stretchPct: 25,
    });
  });

  it("marks the stretch done once it is fully invested", () => {
    const model = allowanceCardModel(
      makeAllowance({ stretchTarget: 2000, stretchInvested: 2000 }),
      month,
      MONTH_END,
    );
    expect(model).toMatchObject({ stretchDone: true, stretchPct: 100 });
  });

  it("has no stretch when none is set", () => {
    const model = allowanceCardModel(
      makeAllowance({ stretchTarget: 0, stretchInvested: 0 }),
      month,
      MONTH_END,
    );
    expect(model).toMatchObject({ hasStretch: false, stretchDone: false, stretchPct: 0 });
  });

  it("spreads what is left over the days to the month end", () => {
    const model = allowanceCardModel(
      makeAllowance({ stillAvailable: 6990, daysRemaining: 12 }),
      month,
      MONTH_END,
    );
    expect(model.pace).toEqual(paceWindow(month, 12, MONTH_END));
    expect(model.dailyPace).toBe(582.5);
  });

  it("spreads what is left only up to the chosen end day, rounded to cents", () => {
    const model = allowanceCardModel(
      makeAllowance({ stillAvailable: 940, daysRemaining: 12 }),
      month,
      23,
    );
    expect(model.pace?.days).toBe(5);
    expect(model.dailyPace).toBe(188);
    expect(
      allowanceCardModel(makeAllowance({ stillAvailable: 1000, daysRemaining: 12 }), month, 21)
        .dailyPace,
    ).toBe(333.33);
  });

  it("has no pace once the month is closed", () => {
    const model = allowanceCardModel(makeAllowance({ daysRemaining: 0 }), "2026-08", MONTH_END);
    expect(model.pace).toBeNull();
    expect(model.dailyPace).toBeNull();
  });

  it("knows whether anything is claimed off the top", () => {
    expect(
      allowanceCardModel(makeAllowance({ investmentFloor: 0, goalTarget: 0 }), month, MONTH_END)
        .hasReservation,
    ).toBe(false);
    expect(
      allowanceCardModel(makeAllowance({ investmentFloor: 0, goalTarget: 500 }), month, MONTH_END)
        .hasReservation,
    ).toBe(true);
    expect(
      allowanceCardModel(makeAllowance({ investmentFloor: 8000, goalTarget: 0 }), month, MONTH_END)
        .hasReservation,
    ).toBe(true);
  });

  it("picks the tone from what is still available", () => {
    expect(allowanceCardModel(makeAllowance({ stillAvailable: -10 }), month, MONTH_END).tone).toBe(
      "overspent",
    );
    expect(
      allowanceCardModel(makeAllowance({ stillAvailable: 10, spentPct: 95 }), month, MONTH_END)
        .tone,
    ).toBe("tight");
    expect(allowanceCardModel(makeAllowance(), month, MONTH_END).tone).toBe("ok");
  });
});

describe("paceCopy", () => {
  const toMonthEnd = paceWindow("2026-09", 12, MONTH_END);

  it("says how much was overspent, as a positive amount", () => {
    expect(paceCopy(-250, toMonthEnd, 10)).toEqual({ key: "overspent", amount: 250 });
  });

  it("gives the daily pace to the month end", () => {
    expect(paceCopy(6990, toMonthEnd, 582.5)).toEqual({ key: "pace", amount: 582.5, days: 12 });
  });

  it("names the chosen end day when the pace stops early", () => {
    expect(paceCopy(940, paceWindow("2026-09", 12, 23), 188)).toEqual({
      key: "paceUntil",
      amount: 188,
      days: 5,
      day: 23,
    });
  });

  it("says the month is closed when there is no pace", () => {
    expect(paceCopy(100, null, null)).toEqual({ key: "monthClosed" });
  });
});

describe("endDayOptions", () => {
  it("offers every day from today to the day before the month end", () => {
    const days = endDayOptions(paceWindow("2026-09", 12, MONTH_END));
    expect(days[0]).toBe(19);
    expect(days.at(-1)).toBe(29);
    expect(days).toHaveLength(11);
  });

  it("offers nothing but the month end on its last day", () => {
    expect(endDayOptions(paceWindow("2026-09", 1, MONTH_END))).toEqual([]);
  });
});
