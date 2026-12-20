/**
 * Strips characters that let a value forge UI structure or reading order.
 *
 * Values flow from user-controlled places (a CSV-imported merchant name, a
 * scanned receipt, a sentence the model distilled into a "memory") into the
 * confirmation card the user approves and into the system prompt of every
 * later conversation, so they are rendered as a single clean line.
 */
export function clean(value: string): string {
  return (
    value
      // C0/C1 control characters. A newline here would let a value fake extra
      // rows in the confirmation card, or extra lines in the system prompt.
      // eslint-disable-next-line no-control-regex -- matching control characters is the point of this regex
      .replace(/[\u0000-\u001F\u007F-\u009F]/g, " ")
      // Zero-width and bidi-override characters, which can hide or visually
      // reverse part of a rendered amount.
      .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "")
      .replace(/\s+/g, " ")
      .trim()
  );
}
