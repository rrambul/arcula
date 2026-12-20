/**
 * Bounded TTL map. Inserting past the cap first sweeps expired entries and,
 * if that is not enough, evicts the oldest-inserted entries. Keys come from
 * request input (user ids), so without a cap a flood of distinct keys would
 * grow it without limit.
 */
export class BoundedTtlMap<V extends { expiresAt: number }> {
  private readonly map = new Map<string, V>();

  constructor(private readonly maxEntries: number) {}

  get size(): number {
    return this.map.size;
  }

  /** Returns the live value, deleting (and not returning) an expired one. */
  get(key: string, now = Date.now()): V | undefined {
    const value = this.map.get(key);
    if (!value) return undefined;
    if (value.expiresAt <= now) {
      this.map.delete(key);
      return undefined;
    }
    return value;
  }

  set(key: string, value: V, now = Date.now()): void {
    // Re-insert so the entry moves to the end (newest) of the insertion order.
    this.map.delete(key);
    if (this.map.size >= this.maxEntries) {
      this.sweep(now);
      while (this.map.size >= this.maxEntries) {
        const oldest = this.map.keys().next();
        if (oldest.done) break;
        this.map.delete(oldest.value);
      }
    }
    this.map.set(key, value);
  }

  delete(key: string): void {
    this.map.delete(key);
  }

  private sweep(now: number): void {
    for (const [key, value] of this.map) {
      if (value.expiresAt <= now) this.map.delete(key);
    }
  }
}
