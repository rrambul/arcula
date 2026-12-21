import { CreditCardEntity, CreditCardProps } from "./credit-card.entity";

describe("CreditCardEntity", () => {
  const baseProps: CreditCardProps = {
    id: "cc-1",
    userId: "user-1",
    name: "Nubank",
    brand: "Mastercard",
    creditLimit: 10000,
    closingDay: 5,
    dueDay: 12,
    color: "#8B5CF6",
    icon: "credit-card",
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
  };

  it("exposes all props via getters", () => {
    const entity = new CreditCardEntity(baseProps);

    expect(entity.id).toBe("cc-1");
    expect(entity.userId).toBe("user-1");
    expect(entity.name).toBe("Nubank");
    expect(entity.brand).toBe("Mastercard");
    expect(entity.creditLimit).toBe(10000);
    expect(entity.closingDay).toBe(5);
    expect(entity.dueDay).toBe(12);
    expect(entity.color).toBe("#8B5CF6");
    expect(entity.icon).toBe("credit-card");
  });

  it("handles null brand, color, icon", () => {
    const entity = new CreditCardEntity({ ...baseProps, brand: null, color: null, icon: null });

    expect(entity.brand).toBeNull();
    expect(entity.color).toBeNull();
    expect(entity.icon).toBeNull();
  });

  it("returns a plain object via toPlain()", () => {
    const entity = new CreditCardEntity(baseProps);
    const plain = entity.toPlain();

    expect(plain).toEqual(baseProps);
  });

  it("toPlain() returns a new object (not the same reference)", () => {
    const entity = new CreditCardEntity(baseProps);
    const plain = entity.toPlain();

    expect(plain).not.toBe(baseProps);
  });
});

/** A UTC calendar date as `YYYY-MM-DD`. */
function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function card(closingDay: number, dueDay: number) {
  return new CreditCardEntity({
    id: "cc-1",
    userId: "user-1",
    name: "Nubank",
    brand: null,
    creditLimit: 10000,
    closingDay,
    dueDay,
    color: null,
    icon: null,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
  });
}

/** The cycle as `YYYY-MM-DD` strings, easier to read in an assertion. */
function cycle(month: string, closingDay: number, dueDay: number) {
  const { start, end, due } = card(closingDay, dueDay).statementCycle(month);
  return { start: toIsoDate(start), end: toIsoDate(end), due: toIsoDate(due) };
}

describe("CreditCardEntity.statementCycle", () => {
  it("runs from the day after last month's closing day to this month's, due later the same month", () => {
    expect(cycle("2026-06", 5, 15)).toEqual({
      start: "2026-05-06",
      end: "2026-06-05",
      due: "2026-06-15",
    });
  });

  it("is due the next month when the due day is not after the closing day", () => {
    expect(cycle("2026-06", 25, 5)).toEqual({
      start: "2026-05-26",
      end: "2026-06-25",
      due: "2026-07-05",
    });
    // Same day for both: the statement closes and is due a month later.
    expect(cycle("2026-06", 10, 10).due).toBe("2026-07-10");
  });

  it("crosses the year at both ends", () => {
    expect(cycle("2026-01", 10, 3)).toEqual({
      start: "2025-12-11",
      end: "2026-01-10",
      due: "2026-02-03",
    });
    expect(cycle("2026-12", 28, 8)).toEqual({
      start: "2026-11-29",
      end: "2026-12-28",
      due: "2027-01-08",
    });
  });

  it("clamps a closing day past the month's end, so cycles neither overlap nor leave a gap", () => {
    // February has no 31st: it closes on the 28th, and March starts on the 1st.
    expect(cycle("2026-02", 31, 10)).toEqual({
      start: "2026-02-01",
      end: "2026-02-28",
      due: "2026-03-10",
    });
    expect(cycle("2026-03", 31, 10).start).toBe("2026-03-01");
    // April closes on the 30th, after March's 31st.
    expect(cycle("2026-04", 31, 10)).toMatchObject({ start: "2026-04-01", end: "2026-04-30" });
    expect(cycle("2026-04", 30, 10).start).toBe("2026-03-31");
  });

  it("keeps the leap day in a leap year", () => {
    expect(cycle("2028-02", 30, 10).end).toBe("2028-02-29");
    expect(cycle("2028-03", 30, 10).start).toBe("2028-03-01");
  });

  it("clamps the due day to the month it falls in", () => {
    // Closing on the 20th, due on the 31st of the same month: April has 30 days.
    expect(cycle("2026-04", 20, 31).due).toBe("2026-04-30");
    // Due the next month, which is February.
    expect(cycle("2026-01", 31, 30).due).toBe("2026-02-28");
  });

  it("returns dates at UTC midnight", () => {
    const { start, end, due } = card(5, 15).statementCycle("2026-06");
    for (const d of [start, end, due]) {
      expect(d.getUTCHours()).toBe(0);
      expect(d.getUTCMinutes()).toBe(0);
    }
  });
});
