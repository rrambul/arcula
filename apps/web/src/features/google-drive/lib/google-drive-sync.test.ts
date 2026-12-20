import { describe, it, expect } from "vitest";
import {
  callbackProblem,
  formatSyncTime,
  syncResultMessage,
  driveErrorKey,
} from "./google-drive-sync";

describe("syncResultMessage", () => {
  it("reports an up-to-date run, a full run and a partial run", () => {
    expect(syncResultMessage({ synced: 0, remaining: 0 })).toEqual({
      key: "syncUpToDate",
      values: { count: 0, remaining: 0 },
    });
    expect(syncResultMessage({ synced: 3, remaining: 0 }).key).toBe("syncDone");
    expect(syncResultMessage({ synced: 12, remaining: 4 })).toEqual({
      key: "syncPartial",
      values: { count: 12, remaining: 4 },
    });
  });
});

describe("formatSyncTime", () => {
  it("formats in the given locale", () => {
    const iso = "2026-10-29T15:04:00.000Z";
    expect(formatSyncTime(iso, "en-US")).toBe(
      new Intl.DateTimeFormat("en-US", { dateStyle: "short", timeStyle: "short" }).format(
        new Date(iso),
      ),
    );
    expect(formatSyncTime(iso, "pt-BR")).toMatch(/^29\/10\/2026/);
  });
});

describe("callbackProblem", () => {
  it("names a denied consent, a missing code and nothing wrong", () => {
    expect(callbackProblem({ error: "access_denied", code: null, state: null })).toBe(
      "callbackDenied",
    );
    expect(callbackProblem({ error: null, code: "c", state: null })).toBe("callbackMissing");
    expect(callbackProblem({ error: null, code: null, state: "s" })).toBe("callbackMissing");
    expect(callbackProblem({ error: null, code: "c", state: "s" })).toBeNull();
  });
});

describe("driveErrorKey", () => {
  it("names the causes it knows", () => {
    expect(driveErrorKey("Request had insufficient authentication scopes. (403)")).toBe(
      "errorScopes",
    );
    expect(driveErrorKey("User rate limit exceeded. (429)")).toBe("errorQuota");
    expect(driveErrorKey("Quota exceeded for quota metric")).toBe("errorQuota");
    expect(driveErrorKey("File not found: 1AbC. (404)")).toBe("errorNotFound");
  });

  it("gives null for a cause it cannot explain", () => {
    expect(driveErrorKey("socket hang up")).toBeNull();
  });
});
