/**
 * The entry of `options` equal to `value`, or undefined. Turns a `<select>`'s
 * string value back into the union or enum its options were rendered from,
 * without an unchecked cast.
 */
export function pickOption<T extends string>(options: readonly T[], value: string): T | undefined {
  return options.find((option) => option === value);
}
