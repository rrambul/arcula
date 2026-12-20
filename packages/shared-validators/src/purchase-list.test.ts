import { describe, it, expect } from "vitest";
import { setPurchaseListItemsBoughtSchema } from "./purchase-list";

describe("setPurchaseListItemsBoughtSchema", () => {
  it("takes the bought flag to set on every item", () => {
    expect(setPurchaseListItemsBoughtSchema.parse({ bought: true })).toEqual({ bought: true });
    expect(setPurchaseListItemsBoughtSchema.parse({ bought: false })).toEqual({ bought: false });
  });

  it("refuses a body without a boolean flag", () => {
    expect(setPurchaseListItemsBoughtSchema.safeParse({}).success).toBe(false);
    expect(setPurchaseListItemsBoughtSchema.safeParse({ bought: "yes" }).success).toBe(false);
  });
});
