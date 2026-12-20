import { describe, it, expect } from "vitest";
import {
  PATHNAME_HEADER,
  ROOT_ISLAND_NAMESPACES,
  clientMessagesFor,
  usesDocumentScroll,
} from "./route-shell";
import enMessages from "../../messages/en.json";

describe("usesDocumentScroll", () => {
  it("lets the marketing page scroll the document", () => {
    expect(usesDocumentScroll("/welcome")).toBe(true);
  });

  it("lets the legal pages scroll the document", () => {
    expect(usesDocumentScroll("/privacy")).toBe(true);
    expect(usesDocumentScroll("/terms")).toBe(true);
  });

  it("keeps the app shell scrolling its own pane", () => {
    expect(usesDocumentScroll("/")).toBe(false);
    expect(usesDocumentScroll("/transactions")).toBe(false);
  });

  it("falls back to the app shell when the middleware set no header", () => {
    expect(usesDocumentScroll(null)).toBe(false);
    expect(usesDocumentScroll(undefined)).toBe(false);
  });
});

describe("clientMessagesFor", () => {
  const messages = { landing: { a: "1" }, theme: { b: "2" }, errors: {}, legal: {}, common: {} };

  it("trims the catalog to the root islands on the landing page", () => {
    expect(Object.keys(clientMessagesFor(messages, "/welcome")).sort()).toEqual(
      [...ROOT_ISLAND_NAMESPACES].sort(),
    );
  });

  it("keeps the whole catalog on app routes", () => {
    expect(clientMessagesFor(messages, "/transactions")).toBe(messages);
  });

  it("keeps the whole catalog when the pathname is unknown", () => {
    expect(clientMessagesFor(messages, null)).toBe(messages);
  });

  it("skips namespaces the catalog does not have", () => {
    expect(clientMessagesFor({ theme: {} }, "/welcome")).toEqual({ theme: {} });
  });

  it("carries every namespace the root-layout islands actually read", () => {
    const trimmed = clientMessagesFor(enMessages, "/welcome");
    // query-provider, cookie-consent and theme-toggle render on every route.
    for (const namespace of ["errors", "legal", "theme"]) {
      expect(trimmed).toHaveProperty(namespace);
    }
  });
});

describe("PATHNAME_HEADER", () => {
  it("is a lowercase header name so Headers.get() matches", () => {
    expect(PATHNAME_HEADER).toBe(PATHNAME_HEADER.toLowerCase());
  });
});
