import {
  detectDecimalSeparator,
  nonEmpty,
  parseAmount,
  parseDate,
  parseModelObject,
  toInt,
} from "./import-parsing";

describe("parseModelObject", () => {
  it("returns the object the model answered, fences included", () => {
    expect(parseModelObject('```json\n{"a":1}\n```')).toEqual({ a: 1 });
  });

  it("returns null for a non-object or unparseable answer", () => {
    expect(parseModelObject("[1]")).toEqual([1]);
    expect(parseModelObject('"text"')).toBeNull();
    expect(parseModelObject("42")).toBeNull();
    expect(parseModelObject("nope")).toBeNull();
  });
});

describe("toInt", () => {
  it("accepts non-negative integers, as numbers or numeric strings", () => {
    expect(toInt(3, 0)).toBe(3);
    expect(toInt("2", 0)).toBe(2);
    expect(toInt(0, 9)).toBe(0);
  });

  it("falls back for negatives, fractions and junk", () => {
    expect(toInt(-1, 7)).toBe(7);
    expect(toInt(1.5, 7)).toBe(7);
    expect(toInt("x", 7)).toBe(7);
    expect(toInt(undefined, 7)).toBe(7);
  });
});

describe("nonEmpty", () => {
  it("trims a string and rejects blanks and non-strings", () => {
    expect(nonEmpty("  Nubank ")).toBe("Nubank");
    expect(nonEmpty("   ")).toBeNull();
    expect(nonEmpty(null)).toBeNull();
    expect(nonEmpty(5)).toBeNull();
  });
});

describe("parseDate", () => {
  it("reads an ISO date whatever the declared format, zero-padding month and day", () => {
    expect(parseDate("2026-4-3", "DD/MM/YYYY")).toBe("2026-04-03");
    expect(parseDate("2026-04-03T10:00:00", "MM/DD/YYYY")).toBe("2026-04-03");
  });

  it("reads the same 03/04 as April 3rd under DD/MM and March 4th under MM/DD", () => {
    expect(parseDate("03/04/2026", "DD/MM/YYYY")).toBe("2026-04-03");
    expect(parseDate("03/04/2026", "MM/DD/YYYY")).toBe("2026-03-04");
  });

  it("honours a year-first format and dot or dash separators", () => {
    expect(parseDate("2026/04/03", "YYYY/MM/DD")).toBe("2026-04-03");
    expect(parseDate("03.04.2026", "DD/MM/YYYY")).toBe("2026-04-03");
    expect(parseDate("03-04-2026", "DD/MM/YYYY")).toBe("2026-04-03");
  });

  it("expands a two-digit year into the 2000s", () => {
    expect(parseDate("03/04/26", "DD/MM/YYYY")).toBe("2026-04-03");
  });

  it("rejects blanks, too few parts and impossible months or days", () => {
    expect(parseDate("", "DD/MM/YYYY")).toBeNull();
    expect(parseDate("03/04", "DD/MM/YYYY")).toBeNull();
    expect(parseDate("03/13/2026", "DD/MM/YYYY")).toBeNull();
    expect(parseDate("32/04/2026", "DD/MM/YYYY")).toBeNull();
    expect(parseDate("03/04/20x6", "DD/MM/YYYY")).toBeNull();
  });
});

describe("parseAmount", () => {
  it("reads comma-decimal amounts, dropping thousands separators and currency symbols", () => {
    expect(parseAmount("1.234,56", ",")).toBe(1234.56);
    expect(parseAmount("R$ 50,00", ",")).toBe(50);
    expect(parseAmount("-23,90", ",")).toBe(-23.9);
  });

  it("reads dot-decimal amounts, dropping comma thousands separators", () => {
    expect(parseAmount("1,234.56", ".")).toBe(1234.56);
    expect(parseAmount("-23.90", ".")).toBe(-23.9);
  });

  it("returns null when there are no digits at all", () => {
    expect(parseAmount("n/a", ",")).toBeNull();
    expect(parseAmount("", ".")).toBeNull();
  });
});

describe("detectDecimalSeparator", () => {
  it("reads a dot from amounts like -23.90", () => {
    expect(detectDecimalSeparator(["-23.90", "150.00", "-210.5"])).toBe(".");
  });

  it("reads a comma from amounts like -23,90 and R$ 1.234,56", () => {
    expect(detectDecimalSeparator(["-23,90", "R$ 1.234,56"])).toBe(",");
  });

  it("takes the later mark as the decimal when both appear", () => {
    expect(detectDecimalSeparator(["1,234.56"])).toBe(".");
    expect(detectDecimalSeparator(["1.234,56"])).toBe(",");
  });

  it("reads a mark seen twice as thousands, so the other one is the decimal", () => {
    expect(detectDecimalSeparator(["1.234.567"])).toBe(",");
    expect(detectDecimalSeparator(["1,234,567"])).toBe(".");
  });

  it("says nothing when no amount tells: whole numbers, three digits after, a tie", () => {
    expect(detectDecimalSeparator(["150", "-23"])).toBeNull();
    expect(detectDecimalSeparator(["1.234", "5,678"])).toBeNull();
    expect(detectDecimalSeparator(["1.5", "2,5"])).toBeNull();
    expect(detectDecimalSeparator([])).toBeNull();
  });
});
