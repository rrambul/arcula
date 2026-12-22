import { describe, it, expect, afterEach } from "vitest";
import {
  formatCurrency,
  formatCompactCurrency,
  MINUS_SIGN,
  formatDate,
  formatMonthDisplay,
  setCurrencyConfig,
  localeForCurrency,
  round2,
  round4,
  signedPercent,
} from "./format";

describe("formatCurrency", () => {
  it("formats positive amount in BRL with default locale", () => {
    const result = formatCurrency(1234.56);

    expect(result).toContain("1.234,56");
    expect(result).toContain("R$");
  });

  it("formats zero correctly", () => {
    const result = formatCurrency(0);

    expect(result).toContain("0,00");
    expect(result).toContain("R$");
  });

  it("formats negative amount correctly", () => {
    const result = formatCurrency(-500.75);

    expect(result).toBe("\u2212R$\u00a0500,75");
  });

  it("writes a negative's sign as the typographic minus in every locale, never a hyphen", () => {
    expect(formatCurrency(-5, "USD", "en-US")).toBe("\u2212$5.00");
    expect(formatCurrency(-5, "EUR", "de-DE")).toBe("\u22125,00\u00a0€");
    expect(formatCurrency(-1234.5, "BRL", "en-US")).toBe("\u2212R$1,234.50");
    expect(formatCurrency(-1234.5)).not.toContain("-");
    expect(MINUS_SIGN).toBe("\u2212");
  });

  it("gives a positive amount no sign", () => {
    expect(formatCurrency(5, "USD", "en-US")).toBe("$5.00");
    expect(formatCurrency(5)).toBe("R$\u00a05,00");
  });

  it("formats large amounts correctly", () => {
    const result = formatCurrency(1000000.99);

    expect(result).toContain("1.000.000,99");
    expect(result).toContain("R$");
  });

  it("rounds to 2 decimal places", () => {
    const result = formatCurrency(10.999);

    expect(result).toContain("11,00");
  });

  it("supports USD currency", () => {
    const result = formatCurrency(1234.56, "USD", "en-US");

    expect(result).toContain("1,234.56");
    expect(result).toContain("$");
  });

  it("supports EUR currency", () => {
    const result = formatCurrency(1234.56, "EUR", "de-DE");

    expect(result).toContain("1.234,56");
    expect(result).toContain("€");
  });
});

describe("formatCompactCurrency", () => {
  afterEach(() => {
    setCurrencyConfig({ currency: "BRL", locale: "pt-BR" });
  });

  it("abbreviates in the locale's words, with at most one decimal", () => {
    expect(formatCompactCurrency(10000)).toBe("R$\u00a010\u00a0mil");
    expect(formatCompactCurrency(2500)).toBe("R$\u00a02,5\u00a0mil");
    expect(formatCompactCurrency(10000, "BRL", "en-US")).toBe("R$10K");
    expect(formatCompactCurrency(7500, "BRL", "en-US")).toBe("R$7.5K");
    expect(formatCompactCurrency(1_234_567, "BRL", "en-US")).toBe("R$1.2M");
    expect(formatCompactCurrency(0, "BRL", "en-US")).toBe("R$0");
  });

  it("writes a negative tick with the typographic minus", () => {
    expect(formatCompactCurrency(-2500, "BRL", "en-US")).toBe("\u2212R$2.5K");
  });

  it("follows the configured currency and locale", () => {
    setCurrencyConfig({ currency: "USD", locale: "en-US" });
    expect(formatCompactCurrency(25000)).toBe("$25K");
  });
});

describe("formatDate", () => {
  it("formats date in pt-BR locale", () => {
    expect(formatDate(new Date("2026-04-16T00:00:00.000Z"))).toBe("16/04/2026");
  });

  it("formats first day of month correctly", () => {
    expect(formatDate(new Date("2026-01-01T00:00:00.000Z"))).toBe("01/01/2026");
  });

  it("formats last day of month correctly", () => {
    expect(formatDate(new Date("2026-12-31T00:00:00.000Z"))).toBe("31/12/2026");
  });

  it("supports en-US locale", () => {
    expect(formatDate(new Date("2026-04-16T00:00:00.000Z"), "en-US")).toBe("04/16/2026");
  });

  it("shows the stored calendar day regardless of timezone (no off-by-one)", () => {
    // A date-only value stored at UTC midnight must render as that same day,
    // even in a negative-offset timezone like Brazil (UTC−3).
    expect(formatDate(new Date("2026-06-05T00:00:00.000Z"))).toBe("05/06/2026");
  });
});

describe("formatMonthDisplay", () => {
  it("formats month string in pt-BR locale", () => {
    const result = formatMonthDisplay("2026-04");

    expect(result).toMatch(/abril.*2026/i);
  });

  it("formats January correctly", () => {
    const result = formatMonthDisplay("2026-01");

    expect(result).toMatch(/janeiro.*2026/i);
  });

  it("formats December correctly", () => {
    const result = formatMonthDisplay("2026-12");

    expect(result).toMatch(/dezembro.*2026/i);
  });

  it("supports en-US locale", () => {
    const result = formatMonthDisplay("2026-04", "en-US");

    expect(result).toMatch(/april.*2026/i);
  });
});

describe("setCurrencyConfig / localeForCurrency", () => {
  afterEach(() => {
    // Reset to defaults so other tests are unaffected
    setCurrencyConfig({ currency: "BRL", locale: "pt-BR" });
  });

  it("maps currency codes to locales", () => {
    expect(localeForCurrency("USD")).toBe("en-US");
    expect(localeForCurrency("EUR")).toBe("de-DE");
    expect(localeForCurrency("GBP")).toBe("en-GB");
    expect(localeForCurrency("BRL")).toBe("pt-BR");
    expect(localeForCurrency("UNKNOWN")).toBe("pt-BR");
  });

  it("changes the default currency used by formatCurrency", () => {
    setCurrencyConfig({ currency: "USD", locale: "en-US" });
    const result = formatCurrency(1234.56);
    expect(result).toContain("$");
    expect(result).toContain("1,234.56");
  });
});

describe("round2 / round4", () => {
  it("rounds money to cents and rates to four places", () => {
    expect(round2(10.005)).toBe(10.01);
    expect(round2(0.1 + 0.2)).toBe(0.3);
    expect(round4(0.123456)).toBe(0.1235);
  });
});

describe("signedPercent", () => {
  it("renders a decimal as a signed percentage to one place", () => {
    expect(signedPercent(0.1234)).toBe("+12.3%");
    expect(signedPercent(-0.1234)).toBe("-12.3%");
    expect(signedPercent(0)).toBe("+0.0%");
  });
});
