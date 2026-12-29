import { describe, it, expect } from "vitest";
import { limitBarSplit } from "./limit-bar";

describe("limitBarSplit", () => {
  it("fills the track in proportion to the limit", () => {
    expect(limitBarSplit(25, 100)).toEqual({ within: 25, over: 0 });
    expect(limitBarSplit(100, 100)).toEqual({ within: 100, over: 0 });
  });

  it("splits the track at the limit once the value passes it", () => {
    expect(limitBarSplit(200, 100)).toEqual({ within: 50, over: 50 });
    expect(limitBarSplit(125, 100)).toEqual({ within: 80, over: 20 });
  });

  it("is all over the limit when there is none to use up", () => {
    expect(limitBarSplit(10, 0)).toEqual({ within: 0, over: 100 });
  });

  it("stays empty without a value, limit or not", () => {
    expect(limitBarSplit(0, 100)).toEqual({ within: 0, over: 0 });
    expect(limitBarSplit(0, 0)).toEqual({ within: 0, over: 0 });
    expect(limitBarSplit(-5, 100)).toEqual({ within: 0, over: 0 });
  });
});
