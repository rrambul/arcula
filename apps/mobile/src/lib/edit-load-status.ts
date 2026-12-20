/** Why an edit form is not shown yet, or null once it can be. */
export type EditLoadStatus = "loading" | "error" | "not-found";

/**
 * The state of the record an edit screen loads. `query.data` is the record,
 * `null` when the list has no such record, or undefined while it loads. A
 * record that is there wins over a failed refetch.
 */
export function editLoadStatus(
  editing: boolean,
  query: { data: unknown; error: unknown },
): EditLoadStatus | null {
  if (!editing || query.data) return null;
  if (query.error) return "error";
  if (query.data === null) return "not-found";
  return "loading";
}
