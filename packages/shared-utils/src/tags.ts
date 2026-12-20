/** Comma-separated tag input → unique, trimmed tags (at most the first 10 entries). */
export function parseTags(value: string): string[] {
  return Array.from(
    new Set(
      value
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 10),
    ),
  );
}
