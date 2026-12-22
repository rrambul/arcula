import type { SessionInfo } from "@arcula/shared-types";

/** A signed-in device's browser and system, read from its user agent; null when unknown. */
export interface DeviceParts {
  browser: string | null;
  os: string | null;
}

// Order matters: Edge, Opera and Samsung Internet also say "Chrome", and every
// Chromium browser also says "Safari".
const BROWSERS: [RegExp, string][] = [
  [/\bEdg(e|A|iOS)?\//, "Edge"],
  [/\b(OPR|Opera)\//, "Opera"],
  [/\bSamsungBrowser\//, "Samsung Internet"],
  [/\b(Firefox|FxiOS)\//, "Firefox"],
  // HeadlessChrome is Chrome driven by a script (an automated test, a bot).
  [/\b(HeadlessChrome|Chrome|CriOS|Chromium)\//, "Chrome"],
  [/\bVersion\/[\d.]+.*\bSafari\//, "Safari"],
];

// iPhone and iPad before macOS: an iPad can say "Mac OS X" too. Android before Linux.
const SYSTEMS: [RegExp, string][] = [
  [/\biPhone\b/, "iPhone"],
  [/\biPad\b/, "iPad"],
  [/\bAndroid\b/, "Android"],
  [/\bWindows\b/, "Windows"],
  [/\bCrOS\b/, "ChromeOS"],
  [/\b(Macintosh|Mac OS X)\b/, "macOS"],
  [/\bLinux\b/, "Linux"],
];

function firstMatch(userAgent: string, rules: [RegExp, string][]): string | null {
  return rules.find(([pattern]) => pattern.test(userAgent))?.[1] ?? null;
}

/** "Chrome" and "macOS" out of a user agent; nulls for an empty or unknown one. */
export function deviceParts(userAgent: string | null): DeviceParts {
  if (!userAgent?.trim()) return { browser: null, os: null };
  return { browser: firstMatch(userAgent, BROWSERS), os: firstMatch(userAgent, SYSTEMS) };
}

/** This device first, then the others by when they were last used, newest first. */
export function orderSessions(sessions: SessionInfo[]): SessionInfo[] {
  return [...sessions].sort(
    (a, b) =>
      Number(b.current) - Number(a.current) ||
      Date.parse(b.lastActiveAt) - Date.parse(a.lastActiveAt),
  );
}

/** How many devices the list shows before "Show all". */
export const VISIBLE_SESSIONS = 5;
