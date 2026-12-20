import { describe, it, expect } from "vitest";
import { buildCsp, buildSecurityHeaders, sentryOrigin } from "./security-headers";

function directive(csp: string, name: string): string {
  const found = csp.split("; ").find((d) => d.startsWith(`${name} `));
  if (!found) throw new Error(`missing ${name} in ${csp}`);
  return found;
}

describe("buildCsp", () => {
  it("drops 'unsafe-eval' from script-src in production but keeps it for Next dev", () => {
    const prod = directive(buildCsp({ nodeEnv: "production" }), "script-src");
    expect(prod).toBe("script-src 'self' 'unsafe-inline'");

    const dev = directive(buildCsp({ nodeEnv: "development" }), "script-src");
    expect(dev).toContain("'unsafe-eval'");
  });

  it("contacts only this origin by default", () => {
    const csp = buildCsp({ nodeEnv: "production" });
    expect(directive(csp, "connect-src")).toBe("connect-src 'self'");
    expect(directive(csp, "img-src")).toBe("img-src 'self' data: blob:");
    expect(directive(csp, "font-src")).toBe("font-src 'self'");
    expect(csp).not.toContain("https:");
  });

  it("allows the Sentry host only when a DSN is set", () => {
    const csp = buildCsp({
      nodeEnv: "production",
      sentryDsn: "https://key@glitchtip.home.test/3",
    });
    expect(directive(csp, "connect-src")).toBe("connect-src 'self' https://glitchtip.home.test");
  });

  it("keeps framing, base and form restrictions", () => {
    const csp = buildCsp({ nodeEnv: "production" });
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
  });
});

describe("sentryOrigin", () => {
  it("is null for an unset or malformed DSN", () => {
    expect(sentryOrigin(undefined)).toBeNull();
    expect(sentryOrigin("")).toBeNull();
    expect(sentryOrigin("not a url")).toBeNull();
  });
});

describe("buildSecurityHeaders", () => {
  it("returns the CSP plus the standard hardening headers", () => {
    const headers = buildSecurityHeaders({ nodeEnv: "production" });
    expect(headers.map((h) => h.key)).toEqual([
      "Content-Security-Policy",
      "X-Frame-Options",
      "X-Content-Type-Options",
      "Referrer-Policy",
      "Permissions-Policy",
      "X-DNS-Prefetch-Control",
      "Strict-Transport-Security",
    ]);
    expect(headers[0]!.value).toBe(buildCsp({ nodeEnv: "production" }));
    expect(headers.find((h) => h.key === "X-Frame-Options")!.value).toBe("DENY");
    expect(headers.find((h) => h.key === "X-DNS-Prefetch-Control")!.value).toBe("off");
  });
});
