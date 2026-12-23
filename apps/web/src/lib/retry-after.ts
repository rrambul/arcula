/**
 * How long a `Retry-After` header asks the client to wait, in ms: either
 * whole seconds ("2") or an HTTP date. 0 when the header is missing, invalid
 * or already past.
 */
export function retryAfterMs(header: string | null, now: number = Date.now()): number {
  if (!header) return 0;
  const value = header.trim();
  if (/^\d+$/.test(value)) return Number(value) * 1000;
  const at = Date.parse(value);
  return Number.isNaN(at) ? 0 : Math.max(0, at - now);
}
