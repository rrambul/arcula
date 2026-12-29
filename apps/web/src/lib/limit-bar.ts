export interface LimitBarSplit {
  /** Width of the part inside the limit, in % of the track. */
  within: number;
  /** Width of the part past the limit, in % of the track. 0 while inside it. */
  over: number;
}

/**
 * How a bar of `value` against `limit` is drawn. Up to the limit, the whole track
 * is the limit. Past it, the whole track is the value, so the part over the limit
 * keeps its real proportion instead of being cut off at 100%.
 */
export function limitBarSplit(value: number, limit: number): LimitBarSplit {
  if (value <= 0) return { within: 0, over: 0 };
  if (limit <= 0) return { within: 0, over: 100 };
  if (value <= limit) return { within: (value / limit) * 100, over: 0 };
  const within = (limit / value) * 100;
  return { within, over: 100 - within };
}
