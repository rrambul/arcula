/**
 * A calendar date as "15 de mar. de 2026". Not shared-utils' `formatDate`:
 * that one is numeric (15/03/2026) and this screen shows the month's name.
 * Installment dates are calendar days stored at UTC midnight, so they are
 * read in UTC: in Brazil (UTC-3) local time would show the previous day.
 */
export function formatInstallmentDate(date: Date): string {
  return date.toLocaleDateString("pt-BR", {
    timeZone: "UTC",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
