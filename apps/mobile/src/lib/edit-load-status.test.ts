import { describe, expect, it } from "vitest";

import { editLoadStatus } from "./edit-load-status";

describe("editLoadStatus", () => {
  it("is null when not editing", () => {
    expect(editLoadStatus(false, { data: undefined, error: null })).toBeNull();
  });

  it("is null once the record is there", () => {
    expect(editLoadStatus(true, { data: { id: "r1" }, error: null })).toBeNull();
  });

  it("is null when the record is there even if a refetch failed", () => {
    expect(editLoadStatus(true, { data: { id: "r1" }, error: new Error("x") })).toBeNull();
  });

  it("is loading while the record has not arrived", () => {
    expect(editLoadStatus(true, { data: undefined, error: null })).toBe("loading");
  });

  it("is error when the load failed", () => {
    expect(editLoadStatus(true, { data: undefined, error: new Error("x") })).toBe("error");
  });

  it("is not-found when the list has no such record", () => {
    expect(editLoadStatus(true, { data: null, error: null })).toBe("not-found");
  });
});
