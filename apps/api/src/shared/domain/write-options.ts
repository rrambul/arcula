/**
 * Per-write context that is not part of the row being written. `locale` names
 * the language the system category for a linked transaction is created in,
 * the first time it has to be.
 */
export interface WriteOptions {
  locale?: string;
}
