import { round4 } from "./format";

/**
 * XIRR — money-weighted annualized return over irregularly-dated cashflows.
 *
 * Sign convention (an investor's view of a single position):
 *   - money put in (aporte, including the initial) is a NEGATIVE cashflow,
 *   - money taken out (resgate, provento) is POSITIVE,
 *   - the position's current value "today" is a POSITIVE terminal inflow.
 *
 * XIRR is the rate `r` where the net present value of those dated flows is zero,
 * using actual/365 day counting. It is the correct "sua rentabilidade" metric
 * under irregular aportes, where a simple (atual − aplicado) % is misleading.
 */

const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

export interface Cashflow {
  date: Date;
  /** Negative = outflow (money invested); positive = inflow (withdrawn / current value). */
  amount: number;
}

/**
 * @returns the annualized rate as a decimal (0.162 = 16.2% p.a.), or null when it
 * can't be computed: fewer than two flows, all the same sign, all on one day, a
 * total loss, or no convergence.
 */
export function calculateXirr(cashflows: Cashflow[]): number | null {
  if (cashflows.length < 2) return null;
  if (!cashflows.some((c) => c.amount > 0)) return null;
  if (!cashflows.some((c) => c.amount < 0)) return null;

  const times = cashflows.map((c) => c.date.getTime());
  const t0 = Math.min(...times);
  // All on one day: every rate gives the same NPV, so there is no annual rate
  // (without this, the bisection returned the middle of its bracket, 4950%).
  if (Math.max(...times) === t0) return null;
  const years = (d: Date) => (d.getTime() - t0) / YEAR_MS;

  const npv = (rate: number) =>
    cashflows.reduce((sum, c) => sum + c.amount / Math.pow(1 + rate, years(c.date)), 0);

  // Newton-Raphson from a sensible guess.
  let rate = 0.1;
  for (let i = 0; i < 100; i++) {
    const f = npv(rate);
    const d = cashflows.reduce((sum, c) => {
      const t = years(c.date);
      return sum - (t * c.amount) / Math.pow(1 + rate, t + 1);
    }, 0);
    if (!isFinite(d) || Math.abs(d) < 1e-12) break;
    const next = rate - f / d;
    if (!isFinite(next)) break;
    if (Math.abs(next - rate) < 1e-7) {
      return next <= -1 ? null : round4(next);
    }
    rate = next;
  }

  // Bisection fallback over a wide bracket when Newton doesn't settle.
  let lo = -0.999999;
  let hi = 100;
  let flo = npv(lo);
  if (flo * npv(hi) > 0) return null;
  for (let i = 0; i < 256; i++) {
    const mid = (lo + hi) / 2;
    const fmid = npv(mid);
    if (Math.abs(fmid) < 1e-7 || hi - lo < 1e-9) return round4(mid);
    if (flo * fmid < 0) {
      hi = mid;
    } else {
      lo = mid;
      flo = fmid;
    }
  }
  return null;
}
