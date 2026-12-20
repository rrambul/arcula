import { describe, it, expect } from "vitest";
import { stripQueryString, scrubSentryEvent } from "./sentry-scrub";

describe("stripQueryString", () => {
  it("removes the query string and fragment", () => {
    expect(stripQueryString("https://app.test/chat?ask=how+much")).toBe("https://app.test/chat");
    expect(stripQueryString("/transactions#row-3")).toBe("/transactions");
    expect(stripQueryString("/a?b=1#c")).toBe("/a");
  });

  it("leaves a clean url untouched", () => {
    expect(stripQueryString("https://app.test/chat")).toBe("https://app.test/chat");
  });
});

describe("scrubSentryEvent", () => {
  it("strips the request url and breadcrumb urls, keeping everything else", () => {
    const event = {
      message: "boom",
      request: { url: "https://app.test/chat?ask=secret", method: "GET" },
      breadcrumbs: [
        {
          category: "fetch",
          data: { url: "/api/transactions?month=2026-06", method: "GET", status_code: 200 },
        },
        { category: "navigation", data: { from: "/chat?ask=x", to: "/transactions?new=1" } },
        { category: "console", message: "hi" },
      ],
    };

    const out = scrubSentryEvent(event);

    expect(out).toBe(event);
    expect(out.request.url).toBe("https://app.test/chat");
    expect(out.request.method).toBe("GET");
    expect(out.breadcrumbs[0]!.data).toEqual({
      url: "/api/transactions",
      method: "GET",
      status_code: 200,
    });
    expect(out.breadcrumbs[1]!.data).toEqual({ from: "/chat", to: "/transactions" });
    expect(out.breadcrumbs[2]).toEqual({ category: "console", message: "hi" });
  });

  it("tolerates events without request or breadcrumbs", () => {
    expect(scrubSentryEvent({})).toEqual({});
    expect(scrubSentryEvent({ request: {} })).toEqual({ request: {} });
  });
});
