import { describe, expect, it } from "vitest";

import { changedAmounts, seedAmountEdits } from "./amount-edits";

const rows = [
  { id: "a", amount: 500 },
  { id: "b", amount: 200 },
  { id: "c", amount: 75.5 },
];

describe("seedAmountEdits", () => {
  it("maps every row id to its stored amount as text", () => {
    expect(seedAmountEdits(rows)).toEqual({ a: "500", b: "200", c: "75.5" });
  });
});

describe("changedAmounts", () => {
  it("is empty when nothing was typed or every amount is unchanged", () => {
    expect(changedAmounts(rows, {})).toEqual([]);
    expect(changedAmounts(rows, seedAmountEdits(rows))).toEqual([]);
  });

  it("lists only the rows whose amount differs, in row order", () => {
    expect(changedAmounts(rows, { a: "750", b: "200", c: "80" })).toEqual([
      { id: "a", amount: 750 },
      { id: "c", amount: 80 },
    ]);
  });

  it("reads a decimal comma and thousands separator", () => {
    expect(changedAmounts(rows, { a: "1.234,56" })).toEqual([{ id: "a", amount: 1234.56 }]);
  });

  it("skips amounts that are blank, not a number or not positive", () => {
    expect(changedAmounts(rows, { a: "", b: "abc", c: "0" })).toEqual([]);
    expect(changedAmounts(rows, { a: "-10" })).toEqual([]);
  });

  it("ignores edits for rows that are not in the list", () => {
    expect(changedAmounts(rows, { zzz: "999" })).toEqual([]);
  });
});
