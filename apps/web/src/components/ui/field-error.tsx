"use client";

import { useTranslations } from "next-intl";

/**
 * The validation message under a form field. Renders nothing without an
 * error; the id is what the field's `aria-describedby` points at. A message
 * that is a key of the `validation` namespace (shared-validators uses them,
 * see `budget-group.ts`) is translated; any other message shows as given.
 */
export function FieldError({ id, error }: { id: string; error: { message?: string } | undefined }) {
  const t = useTranslations("validation");
  if (!error) return null;
  const message = error.message && t.has(error.message) ? t(error.message) : error.message;
  return (
    <p id={id} className="text-sm text-destructive">
      {message}
    </p>
  );
}
