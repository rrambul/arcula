/**
 * Round axis ticks (steps of 1, 2, 2.5 or 5 times a power of ten) from `min`
 * to `max`, about `count` of them, always crossing zero. Null when there is no
 * range to divide. Charts set their own ticks with it so the steps stay even
 * (0, 2.5, 5, 7.5, 10 mil): the projection, whose axis must reach the goals'
 * total, which Recharts then no longer rounds, and the dashboard trend.
 */
export function niceTicks(min: number, max: number, count: number): number[] | null {
  const low = Math.min(min, 0);
  const high = Math.max(max, 0);
  if (!(high > low) || count < 2) return null;
  const raw = (high - low) / (count - 1);
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const residual = raw / magnitude;
  const nice =
    residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 2.5 ? 2.5 : residual <= 5 ? 5 : 10;
  const step = nice * magnitude;
  if (!Number.isFinite(step) || step <= 0) return null;
  const start = Math.floor(low / step) * step;
  const ticks: number[] = [];
  // The last tick is the first one at or above `high`, so the axis always
  // reaches it (0, 20 mil, 40 mil, 60 mil for goals of 45 mil).
  for (let i = 0; i <= count * 4; i++) {
    const v = start + i * step;
    ticks.push(Math.round(v * 100) / 100);
    if (v >= high - step * 1e-9) break;
  }
  return ticks;
}
