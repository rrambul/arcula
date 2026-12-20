import { describe, expect, it } from "vitest";
import { TransactionType } from "@arcula/shared-types";
import { pickOption } from "./pick-option";

describe("pickOption", () => {
  it("returns the matching enum member", () => {
    expect(pickOption(Object.values(TransactionType), "RECEIVABLE")).toBe(
      TransactionType.RECEIVABLE,
    );
  });

  it("returns a matching literal", () => {
    expect(pickOption(["ALL", "PAID"], "ALL")).toBe("ALL");
  });

  it("returns undefined for a value that is not an option", () => {
    expect(pickOption(Object.values(TransactionType), "OTHER")).toBeUndefined();
  });
});
