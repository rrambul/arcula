import { parseMarketRates } from "./market-rates-setting";

describe("parseMarketRates", () => {
  it.each([undefined, "", "  ", "on", "ON", " On "])("reads %j as on", (raw) => {
    expect(parseMarketRates(raw)).toBe(true);
  });

  it.each(["off", "OFF", " off "])("reads %j as off", (raw) => {
    expect(parseMarketRates(raw)).toBe(false);
  });

  it.each(["of", "false", "0", "no", "disabled"])("refuses %j", (raw) => {
    expect(() => parseMarketRates(raw)).toThrow(/MARKET_RATES must be "on" or "off"/);
  });
});
