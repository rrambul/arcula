/**
 * Total of a planned-vs-realized row and the realized share of it, as a whole
 * percent (0 when the row is empty). The summary's `planned*` figure is only
 * the still-unpaid PLANNED part, so the month's full plan is
 * realized + planned + overdue.
 */
export function realizedShare(
  planned: number,
  realized: number,
  overdue: number,
): { total: number; realizedPct: number } {
  const total = planned + realized + overdue;
  const realizedPct = total > 0 ? Math.round((realized / total) * 100) : 0;
  return { total, realizedPct };
}
