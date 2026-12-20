/** Pure helpers the legal pages render from. */

/** A piece of a legal paragraph: plain text, or the contact email to link. */
export type LegalTextPart = { kind: "text"; text: string } | { kind: "email"; email: string };

/**
 * Splits a paragraph around every mention of `email`, so the page can render
 * the address as a `mailto:` link and keep the rest as text.
 */
export function splitOnEmail(paragraph: string, email: string): LegalTextPart[] {
  if (!email) return [{ kind: "text", text: paragraph }];
  const parts: LegalTextPart[] = [];
  const pieces = paragraph.split(email);
  pieces.forEach((text, i) => {
    if (text) parts.push({ kind: "text", text });
    if (i < pieces.length - 1) parts.push({ kind: "email", email });
  });
  return parts;
}

/** The anchor id of a section, for the table of contents: `section-1`, `section-2`, … */
export function legalSectionId(index: number): string {
  return `section-${index + 1}`;
}
