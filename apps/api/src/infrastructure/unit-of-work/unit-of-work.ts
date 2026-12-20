/**
 * Runs several repository calls as one database transaction: every write made
 * inside `run` lands together or not at all.
 *
 * Use cases depend on this interface, never on Prisma. The repositories pick
 * the open transaction up on their own (see PrismaUnitOfWork), so their
 * signatures don't carry a transaction client around.
 */
export interface IUnitOfWork {
  /**
   * Runs `work` inside a transaction and returns its result. A call made while
   * another `run` is open joins the outer transaction instead of opening its
   * own, so a use case can call another use case that also uses a unit of work.
   */
  run<T>(work: () => Promise<T>): Promise<T>;
}

export const UNIT_OF_WORK = Symbol("IUnitOfWork");
