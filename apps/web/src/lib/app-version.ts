/**
 * App version metadata, derived from apps/web/package.json at build time via
 * NEXT_PUBLIC_APP_VERSION (wired up in next.config.ts). Keeping a single source
 * of truth means bumping package.json is all that's needed to release a version.
 */
export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? "0.0.0";

/** Display form, e.g. "v0.1.0-beta.1". */
export const APP_VERSION_LABEL = `v${APP_VERSION}`;

/**
 * The version without its pre-release tag ("v0.30.0"), where a narrow row can't
 * hold the whole label. The Beta badge already says the app is a beta.
 */
export const APP_VERSION_SHORT_LABEL = `v${APP_VERSION.replace(/-.*$/, "")}`;

/** True while the version carries a pre-release tag (e.g. "-beta", "-alpha", "-rc"). */
export const IS_BETA = /-(?:beta|alpha|rc)/i.test(APP_VERSION);
