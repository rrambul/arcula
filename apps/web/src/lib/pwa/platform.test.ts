import { describe, it, expect } from "vitest";
import { installSteps, isStandalone } from "./platform";

const IPHONE_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const MAC_SAFARI = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.0 Safari/605.1.15";
const on = (browser: string, ios = "18_0") =>
  IPHONE_SAFARI.replace("Version/18.0", browser).replace("OS 18_0", `OS ${ios}`);

describe("installSteps", () => {
  it.each([
    ["Safari on an iPhone", IPHONE_SAFARI],
    ["Chrome on an iPhone", on("CriOS/131.0")],
    ["Firefox on an iPhone", on("FxiOS/133.0")],
    ["Edge on an iPhone", on("EdgiOS/131.0")],
    ["Chrome on iOS 16.4, the first that allows it", on("CriOS/112.0", "16_4")],
    ["Safari on an older iPhone", on("Version/15.0", "15_6")],
    ["Safari on an iPad that reports a Mac", MAC_SAFARI],
    ["Chrome on an iPad that reports a Mac", MAC_SAFARI.replace("Version/18.0", "CriOS/131.0")],
  ])("points to the Share menu in %s", (_name, userAgent) => {
    expect(installSteps(userAgent, 5)).toBe("share");
  });

  it("points to the browser menu in Firefox on Android", () => {
    expect(
      installSteps("Mozilla/5.0 (Android 15; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0", 5),
    ).toBe("menu");
  });

  it.each([
    ["Chrome before iOS 16.4", on("CriOS/110.0", "16_3"), 5],
    ["Chrome on Android, which has its own prompt", "Linux; Android 15 Chrome/131.0 Mobile", 5],
    ["Safari on a Mac", MAC_SAFARI, 0],
    ["Firefox on a computer", "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Firefox/133.0", 0],
  ])("is null for %s", (_name, userAgent, touch) => {
    expect(installSteps(userAgent, touch)).toBeNull();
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
