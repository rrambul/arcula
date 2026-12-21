import { Prisma } from "@arcula/database";

/**
 * Awaits a Prisma write addressed to one row (an `update` or `delete` by id)
 * and answers null when no row matched, where Prisma throws P2025. A
 * repository reports a missing row and the use case decides what it means
 * (ADR 0008); without this, a row deleted between the use case's read and its
 * write (another tab, a double click) surfaced as a 500.
 */
export async function nullIfMissing<T>(write: PromiseLike<T>): Promise<T | null> {
  try {
    return await write;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return null;
    }
    throw error;
  }
}
