import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

/**
 * Guards the one thing nothing else in the repo checks: that `messages/en.json`
 * and `messages/pt-BR.json` carry exactly the same keys. pt-BR is the DEFAULT
 * locale, so a key added only to en.json breaks the primary market silently —
 * next-intl renders the raw key path to the user. CLAUDE.md lists "no i18n
 * key-parity test" as known debt; this closes it.
 *
 * Lives here rather than next to `src/i18n/` because that directory is excluded
 * from the vitest coverage surface — this sits with the other cross-cutting
 * guardrails in `src/lib` (brand-icon, build-config) that assert repo invariants
 * by reading files off disk.
 */

type Catalog = { [key: string]: unknown };

function loadCatalog(file: string): Catalog {
  return JSON.parse(readFileSync(`messages/${file}`, "utf8")) as Catalog;
}

/** Collapse the nested catalog into "a.b.c" -> leaf value, in file order. */
function flatten(node: Catalog, prefix = "", out = new Map<string, unknown>()) {
  for (const [key, value] of Object.entries(node)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      flatten(value as Catalog, path, out);
    } else {
      out.set(path, value);
    }
  }
  return out;
}

/**
 * Argument names an ICU message interpolates: `{name}`, plus the argument of a
 * `{count, plural, ...}` or `{value, number}` block. Plural bodies (`{# item}`,
 * `one {…}`) name no argument, so they are ignored by construction.
 */
const ICU_ARGUMENT = /\{\s*([A-Za-z0-9_]+)\s*[,}]/g;

function placeholders(message: string): string[] {
  const found = new Set<string>();
  for (const match of message.matchAll(ICU_ARGUMENT)) {
    const name = match[1];
    if (name) found.add(name);
  }
  return [...found].sort();
}

const en = flatten(loadCatalog("en.json"));
const pt = flatten(loadCatalog("pt-BR.json"));

describe("message catalog parity (en ↔ pt-BR)", () => {
  it("carries the same keys in both catalogs", () => {
    // Reported as the offending key paths, not a count: "expected 1249 to be
    // 1248" tells whoever hits this nothing about what to add.
    const missingFromPt = [...en.keys()].filter((key) => !pt.has(key));
    const missingFromEn = [...pt.keys()].filter((key) => !en.has(key));

    expect({ missingFromPt, missingFromEn }).toEqual({
      missingFromPt: [],
      missingFromEn: [],
    });
    expect(en.size).toBeGreaterThan(0);
  });

  it("resolves every key to a non-empty string", () => {
    // A leaf that is an object, a number or "" reaches the UI as a blank or a
    // crash, and neither shows up as a missing key.
    const bad = [...en, ...pt]
      .filter(([, value]) => typeof value !== "string" || value.trim() === "")
      .map(([key, value]) => `${key}: ${JSON.stringify(value)}`);

    expect(bad).toEqual([]);
  });

  it("interpolates the same ICU arguments in both translations", () => {
    // A `{count}` present in en but dropped in pt-BR renders a literal brace —
    // or throws — for the default-locale user.
    const drifted = [...en]
      .filter(([key]) => pt.has(key))
      .map(([key, value]) => ({
        key,
        en: placeholders(String(value)),
        pt: placeholders(String(pt.get(key))),
      }))
      .filter(({ en: a, pt: b }) => a.join("|") !== b.join("|"));

    expect(drifted).toEqual([]);
  });
});
