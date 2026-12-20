import { describe, it, expect } from "vitest";
import { isIosSafari, isStandalone } from "./platform";

const IPHONE_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

describe("isIosSafari", () => {
  it("is true for Safari on an iPhone and on an iPad that reports a Mac", () => {
    expect(isIosSafari(IPHONE_SAFARI, 5)).toBe(true);
    expect(
      isIosSafari(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.0 Safari/605.1.15",
        5,
      ),
    ).toBe(true);
  });

  it("is false for other iOS browsers, desktop Safari and Android", () => {
    expect(isIosSafari(IPHONE_SAFARI.replace("Version/18.0", "CriOS/131.0"), 5)).toBe(false);
    expect(
      isIosSafari(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.0 Safari/605.1.15",
        0,
      ),
    ).toBe(false);
    expect(isIosSafari("Mozilla/5.0 (Linux; Android 15) Chrome/131.0 Mobile", 5)).toBe(false);
  });
});

describe("isStandalone", () => {
  const win = (matches: boolean, standalone?: boolean) =>
    ({ matchMedia: () => ({ matches }), navigator: { standalone } }) as unknown as Window;

  it("reads the display mode, or iOS's navigator.standalone", () => {
    expect(isStandalone(win(true))).toBe(true);
    expect(isStandalone(win(false, true))).toBe(true);
    expect(isStandalone(win(false))).toBe(false);
  });
});
