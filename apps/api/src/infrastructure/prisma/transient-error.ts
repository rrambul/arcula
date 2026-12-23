import { Prisma } from "@arcula/database";

/**
 * Prisma error codes that say the database was busy or out of reach, not that
 * the request was wrong. On a small server under load they come and go: the
 * same request a moment later usually works.
 *
 * - P1001 / P1002: the database server is unreachable or timed out
 * - P1008: an operation timed out
 * - P1017: the server closed the connection
 * - P2024: no connection was free in the pool in time
 * - P2028: transaction API error (a transaction that could not start in time,
 *   or that ran past its timeout and was rolled back)
 * - P2034: a write conflict or deadlock; the transaction can be retried
 */
const TRANSIENT_CODES: ReadonlySet<string> = new Set([
  "P1001",
  "P1002",
  "P1008",
  "P1017",
  "P2024",
  "P2028",
  "P2034",
]);

/**
 * True for a database failure worth retrying: the API answers 503 for it, not
 * 500. A transaction that failed this way was rolled back, so it changed nothing.
 */
export function isTransientDatabaseError(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientInitializationError) return true;
  return error instanceof Prisma.PrismaClientKnownRequestError && TRANSIENT_CODES.has(error.code);
}
