import type { ConfigService } from "@nestjs/config";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  AuthConfig,
  DEFAULT_APP_URL,
  MIN_SECRET_BYTES,
  REFRESH_TOKEN_TTL_DAYS,
  parseAppUrl,
  parseAuthSecret,
} from "./auth-config";

const SECRET = "a".repeat(MIN_SECRET_BYTES);

function configWith(values: Record<string, string | undefined>): ConfigService {
  return { get: jest.fn((key: string) => values[key]) } as unknown as ConfigService;
}

describe("parseAuthSecret", () => {
  it("throws when the secret is missing", () => {
    expect(() => parseAuthSecret(undefined)).toThrow(/AUTH_SECRET must be at least 32 bytes/);
  });

  it("throws when the secret is shorter than 32 bytes, after trimming", () => {
    expect(() => parseAuthSecret("a".repeat(31))).toThrow(/AUTH_SECRET/);
    expect(() => parseAuthSecret(`  ${"a".repeat(31)}  `)).toThrow(/AUTH_SECRET/);
  });

  it("returns the trimmed secret as bytes when it is 32 bytes or more", () => {
    const secret = parseAuthSecret(`  ${SECRET}\n`);
    expect(secret).toBeInstanceOf(Buffer);
    expect(secret.toString("utf8")).toBe(SECRET);
    expect(parseAuthSecret("b".repeat(64)).length).toBe(64);
  });

  it("counts bytes, not characters", () => {
    // 16 two-byte characters are 32 bytes.
    expect(parseAuthSecret("é".repeat(16)).length).toBe(32);
  });
});

describe("parseAppUrl", () => {
  it("defaults to localhost when unset or blank", () => {
    expect(parseAppUrl(undefined)).toBe(DEFAULT_APP_URL);
    expect(parseAppUrl("   ")).toBe(DEFAULT_APP_URL);
  });

  it("strips trailing slashes and surrounding spaces", () => {
    expect(parseAppUrl(" https://money.example.com/// ")).toBe("https://money.example.com");
    expect(parseAppUrl("http://10.0.0.2:3000/")).toBe("http://10.0.0.2:3000");
  });

  it("throws for a protocol other than http or https", () => {
    expect(() => parseAppUrl("ftp://example.com")).toThrow(/APP_URL must start with/);
  });

  it("throws for a value that is not a URL", () => {
    expect(() => parseAppUrl("not a url")).toThrow();
  });
});

describe("AuthConfig", () => {
  it("reads the secret and app url and sets the token lifetimes", () => {
    const config = new AuthConfig(
      configWith({ AUTH_SECRET: SECRET, APP_URL: "http://localhost:3000/" }),
    );
    expect(config.secret.toString("utf8")).toBe(SECRET);
    expect(config.appUrl).toBe("http://localhost:3000");
    expect(config.accessTokenTtlSeconds).toBe(ACCESS_TOKEN_TTL_SECONDS);
    expect(config.refreshTokenTtlMs).toBe(REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
  });

  it("uses Secure cookies only when the app url is https", () => {
    expect(
      new AuthConfig(configWith({ AUTH_SECRET: SECRET, APP_URL: "https://a.example" }))
        .secureCookies,
    ).toBe(true);
    expect(
      new AuthConfig(configWith({ AUTH_SECRET: SECRET, APP_URL: "http://a.example" }))
        .secureCookies,
    ).toBe(false);
    expect(new AuthConfig(configWith({ AUTH_SECRET: SECRET })).secureCookies).toBe(false);
  });

  it("refuses to start without a strong secret", () => {
    expect(() => new AuthConfig(configWith({ AUTH_SECRET: "short" }))).toThrow(/AUTH_SECRET/);
  });
});
