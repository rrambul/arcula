import { describe, it, expect } from "vitest";
import { makeSession } from "@/test-utils";
import { deviceParts, orderSessions } from "./devices";

const UA = {
  chromeMac:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  safariIphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  chromeIphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
  safariIpad:
    "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  safariMac:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7_1) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
  edgeWindows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
  firefoxLinux: "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
  chromeAndroid:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  samsungAndroid:
    "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36",
  operaWindows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 OPR/115.0.0.0",
  chromeOs:
    "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  headlessMac:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36",
};

describe("deviceParts", () => {
  it.each([
    [UA.chromeMac, "Chrome", "macOS"],
    [UA.safariIphone, "Safari", "iPhone"],
    [UA.chromeIphone, "Chrome", "iPhone"],
    [UA.safariIpad, "Safari", "iPad"],
    [UA.safariMac, "Safari", "macOS"],
    [UA.edgeWindows, "Edge", "Windows"],
    [UA.firefoxLinux, "Firefox", "Linux"],
    [UA.chromeAndroid, "Chrome", "Android"],
    [UA.samsungAndroid, "Samsung Internet", "Android"],
    [UA.operaWindows, "Opera", "Windows"],
    [UA.chromeOs, "Chrome", "ChromeOS"],
    [UA.headlessMac, "Chrome", "macOS"],
  ])("reads %s", (userAgent, browser, os) => {
    expect(deviceParts(userAgent)).toEqual({ browser, os });
  });

  it("answers nulls for a missing or blank user agent", () => {
    expect(deviceParts(null)).toEqual({ browser: null, os: null });
    expect(deviceParts("   ")).toEqual({ browser: null, os: null });
  });

  it("keeps what it can read of an unusual one", () => {
    expect(deviceParts("curl/8.4.0")).toEqual({ browser: null, os: null });
    expect(deviceParts("SomeApp/1.0 (Windows NT 10.0)")).toEqual({
      browser: null,
      os: "Windows",
    });
  });
});

describe("orderSessions", () => {
  it("puts this device first, then the rest newest first, without changing the input", () => {
    const old = makeSession({ id: "old", lastActiveAt: "2026-12-01T10:00:00.000Z" });
    const recent = makeSession({ id: "recent", lastActiveAt: "2026-12-19T10:00:00.000Z" });
    const here = makeSession({
      id: "here",
      current: true,
      lastActiveAt: "2026-11-01T10:00:00.000Z",
    });
    const input = [old, here, recent];
    expect(orderSessions(input).map((s) => s.id)).toEqual(["here", "recent", "old"]);
    expect(input.map((s) => s.id)).toEqual(["old", "here", "recent"]);
  });
});
