import { describe, expect, it } from "vitest";
import { parseTags } from "./tags";

describe("parseTags", () => {
  it("trims, drops empties and removes duplicates", () => {
    expect(parseTags(" trip, food ,, trip ")).toEqual(["trip", "food"]);
    expect(parseTags(" work , ,reimbursable,")).toEqual(["work", "reimbursable"]);
  });

  it("keeps at most the first 10 entries", () => {
    expect(parseTags("a,b,c,d,e,f,g,h,i,j,k,l")).toHaveLength(10);
  });

  it("is empty for an empty input", () => {
    expect(parseTags("")).toEqual([]);
  });
});
