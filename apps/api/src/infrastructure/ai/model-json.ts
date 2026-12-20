/**
 * Strips the ```json fences a model sometimes wraps its answer in, despite
 * being told not to. The text is trimmed either way.
 */
export function stripCodeFences(text: string): string {
  return text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");
}

/**
 * Parses the JSON a model answered with, fences and all. Returns `null` when
 * the text is not JSON; callers still have to check the shape of what came
 * back, because a model can answer valid JSON of the wrong type.
 */
export function parseModelJson(text: string): unknown {
  try {
    return JSON.parse(stripCodeFences(text));
  } catch {
    return null;
  }
}

/**
 * The objects in a JSON array the model answered with, so their fields can be
 * read as `unknown` and checked one by one. Anything that is not an array gives
 * `[]`; entries that are not objects are dropped.
 */
export function modelJsonObjects(text: string): Record<string, unknown>[] {
  const parsed = parseModelJson(text);
  if (!Array.isArray(parsed)) return [];
  const items: unknown[] = parsed;
  return items.filter((x): x is Record<string, unknown> => typeof x === "object" && x !== null);
}

/**
 * A field of a model's JSON answer as text: a string as it is, a number or a
 * boolean in its text form, and anything else (missing, null, an object) empty.
 */
export function modelText(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}
