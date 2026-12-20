import { describe, it, expect } from "vitest";
import { buildCsp, buildSecurityHeaders, DEFAULT_POSTHOG_HOST } from "./security-headers";

function directive(csp: string, name: string): string {
  const found = csp.split("; ").find((d) => d.startsWith(`${name} `));
  if (!found) throw new Error(`missing ${name} in ${csp}`);
  return found;
}

describe("buildCsp", () => {
  it("drops 'unsafe-eval' from script-src in production but keeps it for Next dev", () => {
    const prod = directive(buildCsp({ nodeEnv: "production" }), "script-src");
    expect(prod).toBe("script-src 'self' 'unsafe-inline'");
    expect(prod).not.toContain("'unsafe-eval'");

    const dev = directive(buildCsp({ nodeEnv: "development" }), "script-src");
    expect(dev).toContain("'unsafe-eval'");
  });

  it("does not open img-src to every https origin", () => {
    const img = directive(buildCsp({ nodeEnv: "production" }), "img-src");
    expect(img).toBe("img-src 'self' data: blob:");
    expect(img).not.toContain("https:");
  });

  it("allows images and connections to the configured Supabase project", () => {
    const csp = buildCsp({ nodeEnv: "production", supabaseUrl: "https://abc.supabase.co" });
    expect(directive(csp, "img-src")).toContain("https://abc.supabase.co");
    expect(directive(csp, "connect-src")).toContain("https://abc.supabase.co");
  });

  it("allows PostHog on the default host and any configured one", () => {
    const def = directive(buildCsp({ nodeEnv: "production" }), "connect-src");
    expect(def).toContain(DEFAULT_POSTHOG_HOST);
    expect(def).toContain("https://*.posthog.com");

    const eu = directive(
      buildCsp({ nodeEnv: "production", posthogHost: "https://eu.i.posthog.com" }),
      "connect-src",
    );
    expect(eu).toContain("https://eu.i.posthog.com");
  });

  it("includes the API origin in connect-src when configured", () => {
    const csp = buildCsp({ nodeEnv: "production", apiUrl: "https://api.example.com" });
    expect(directive(csp, "connect-src")).toContain("https://api.example.com");
    expect(directive(buildCsp({ nodeEnv: "production" }), "connect-src")).not.toContain(
      "example.com",
    );
  });

  it("keeps framing, base and form restrictions", () => {
    const csp = buildCsp({ nodeEnv: "production" });
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
  });
});

describe("buildSecurityHeaders", () => {
  it("returns the CSP plus the standard hardening headers", () => {
    const headers = buildSecurityHeaders({ nodeEnv: "production" });
    const keys = headers.map((h) => h.key);
    expect(keys).toEqual([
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
  });
});
