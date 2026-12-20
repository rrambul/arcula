export type ChangelogChangeType = "added" | "improved" | "fixed";

export interface ChangelogItem {
  type: ChangelogChangeType;
  en: string;
  pt: string;
}

export interface ChangelogEntry {
  version: string;
  /** ISO date, YYYY-MM-DD. */
  date: string;
  items: ChangelogItem[];
}

/** What a release contains, which is what decides how the version moves. */
export type ReleaseKind = "feature" | "fix";

/** A release is a feature release unless every item in it is a fix. */
export function releaseKind(items: ChangelogItem[]): ReleaseKind {
  return items.some((i) => i.type !== "fixed") ? "feature" : "fix";
}

/**
 * The next version for a release, given what's in it. Anything users gain
 * (added/improved) is a minor bump and resets the patch; a release that only
 * fixes things is a patch bump. Either way the counter restarts at beta.1 —
 * the number carries the meaning, not the counter.
 *
 * Run this rather than eyeballing the last entry. Reading the previous line and
 * adding one is how 0.2.52 stayed frozen for 21 straight releases while the
 * beta counter ran off on its own.
 */
export function nextVersion(current: string, kind: ReleaseKind): string {
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(current);
  if (!m) throw new Error(`Unparseable version: ${current}`);
  const [major, minor, patch] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return kind === "feature"
    ? `${major}.${minor + 1}.0-beta.1`
    : `${major}.${minor}.${patch + 1}-beta.1`;
}

/**
 * In-app changelog, newest first. Whenever you ship user-facing changes, prepend
 * an entry here and set apps/web/package.json to `nextVersion()` of the entry
 * above it — the two are checked against each other in changelog-version.test.ts.
 */
export const CHANGELOG: ChangelogEntry[] = [
  {
    version: "0.1.0-beta.1",
    date: "2026-12-20",
    items: [
      {
        type: "added",
        en: "First release of Arcula, a personal finance app you run on your own server.",
        pt: "Primeira versão do Arcula, um app de finanças pessoais que você roda no seu próprio servidor.",
      },
    ],
  },
];
