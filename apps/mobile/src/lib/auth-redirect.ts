/**
 * What an incoming auth deep link asks the app to do.
 *
 * Supabase sends the user back to `redirectTo` (our custom scheme — universal
 * links would need the apple-app-site-association / assetlinks.json files and
 * are out of scope) with either a PKCE `?code=` to exchange for a session, or
 * `error` / `error_description` when the link is expired or already used.
 */
export type AuthRedirect =
  | { kind: "code"; code: string; recovery: boolean }
  | { kind: "error"; error: string; description: string | null };

/** Decodes a query/fragment value; tolerates malformed escapes. */
function decode(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, " "));
  } catch {
    return value;
  }
}

/**
 * Collects `key=value` pairs from both the query string and the hash fragment
 * (Supabase puts errors in the fragment for some flows). Query wins on ties.
 */
function collectParams(url: string): Map<string, string> {
  const params = new Map<string, string>();
  const hashIndex = url.indexOf("#");
  const beforeHash = hashIndex === -1 ? url : url.slice(0, hashIndex);
  const fragment = hashIndex === -1 ? "" : url.slice(hashIndex + 1);
  const queryIndex = beforeHash.indexOf("?");
  const query = queryIndex === -1 ? "" : beforeHash.slice(queryIndex + 1);

  for (const source of [fragment, query]) {
    for (const pair of source.split("&")) {
      if (!pair) continue;
      const eq = pair.indexOf("=");
      const key = decode(eq === -1 ? pair : pair.slice(0, eq));
      const value = eq === -1 ? "" : decode(pair.slice(eq + 1));
      if (key) params.set(key, value);
    }
  }
  return params;
}

/** The path portion of a deep link, without scheme, host, query or fragment. */
export function pathOf(url: string): string {
  const withoutParams = url.split(/[?#]/)[0] ?? "";
  const schemeEnd = withoutParams.indexOf("://");
  const rest = schemeEnd === -1 ? withoutParams : withoutParams.slice(schemeEnd + 3);
  // Custom scheme links have no host (`arcula://update-password`); Expo Go
  // links do (`exp://host:port/--/update-password`).
  const slash = rest.indexOf("/");
  const path = rest.startsWith("--/") || slash === -1 ? rest : rest.slice(slash);
  return path.replace(/^(\/|--\/)+/, "").replace(/\/+$/, "");
}

/**
 * Parses a URL the OS handed the app. Returns null for anything that is not
 * an auth redirect so ordinary deep links (quick actions, …) pass through.
 */
export function parseAuthRedirect(url: string | null | undefined): AuthRedirect | null {
  if (!url) return null;
  const params = collectParams(url);

  const error = params.get("error") ?? params.get("error_code");
  const description = params.get("error_description");
  if (error || description) {
    return {
      kind: "error",
      error: error ?? "unknown",
      description: description ?? null,
    };
  }

  const code = params.get("code");
  if (code) {
    const path = pathOf(url);
    return {
      kind: "code",
      code,
      recovery: path === "update-password" || params.get("type") === "recovery",
    };
  }

  return null;
}
