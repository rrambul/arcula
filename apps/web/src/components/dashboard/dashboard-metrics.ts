export interface BalanceDelta {
  /** This month's balance minus last month's. */
  delta: number;
  up: boolean;
  show: boolean;
}

/**
 * Month-over-month move of the balance, as an amount. No percentage: a balance
 * near zero (or one that changes sign) turns any percentage into noise like
 * "+212%". `prevSummary` is undefined until the previous month loads, and then
 * no chip is shown.
 */
export function computeBalanceDelta(
  balance: number,
  prevSummary: { balance: number } | undefined,
): BalanceDelta {
  const prevBalance = prevSummary?.balance ?? 0;
  const delta = balance - prevBalance;
  const up = delta >= 0;
  // A "R$ 0,00" chip is noise dressed as a signal — only show a move.
  const show = !!prevSummary && delta !== 0;
  return { delta, up, show };
}
