/**
 * Upper bounds shared by every schema so a client can't push a value past
 * what the database column holds.
 *
 * Money columns are Decimal(12,2), which tops out at 9,999,999,999.99; the cap
 * sits one order of magnitude below that so sums of a few capped values still fit.
 */
export const MAX_MONEY = 999_999_999.99;

/** Most installments one purchase can be split into (an installment purchase or a wishlist item). */
export const MAX_INSTALLMENTS = 48;

/** Largest id list the assign/reorder endpoints accept in one request. */
export const MAX_ID_LIST = 500;

/** A calendar month as `YYYY-MM`, with the month actually in 01..12. */
export const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
