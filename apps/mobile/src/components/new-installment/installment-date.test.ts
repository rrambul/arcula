import { describe, expect, it } from "vitest";

import { formatInstallmentDate } from "./installment-date";

describe("formatInstallmentDate", () => {
  it("spells the month out in Portuguese", () => {
    expect(formatInstallmentDate(new Date("2026-03-15T00:00:00.000Z"))).toBe("15 de mar. de 2026");
  });

  it("pads the day", () => {
    expect(formatInstallmentDate(new Date("2026-01-05T00:00:00.000Z"))).toBe("05 de jan. de 2026");
  });

  it("reads a UTC-midnight calendar day as that day, whatever the device timezone", () => {
    // A date-only value from the API; local time west of UTC would say the 31st.
    expect(formatInstallmentDate(new Date("2026-02-01T00:00:00.000Z"))).toBe("01 de fev. de 2026");
  });
});
