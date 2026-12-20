import jwt from "jsonwebtoken";
import { AccessTokens } from "./access-tokens";
import type { AuthConfig } from "./auth-config";

const SECRET = Buffer.from("s".repeat(32));
const OTHER_SECRET = Buffer.from("o".repeat(32));

describe("AccessTokens", () => {
  const config = { secret: SECRET, accessTokenTtlSeconds: 900 } as unknown as AuthConfig;
  const tokens = new AccessTokens(config);

  const craft = (payload: object, options: jwt.SignOptions, secret: Buffer = SECRET) =>
    jwt.sign(payload, secret, { algorithm: "HS256", ...options });

  afterEach(() => jest.useRealTimers());

  it("signs a token that verifies back to the user id and its issue time in ms", () => {
    jest.useFakeTimers({ now: new Date("2026-01-01T00:00:00.750Z") });
    const signed = tokens.sign("user-1");
    expect(signed.expiresIn).toBe(900);
    // To the millisecond, not the second the standard iat carries.
    expect(tokens.verify(signed.token)).toEqual({
      userId: "user-1",
      issuedAt: Date.parse("2026-01-01T00:00:00.750Z"),
    });
  });

  it("falls back to iat (whole seconds) for a token without the ms claim", () => {
    jest.useFakeTimers({ now: new Date("2026-01-01T00:00:00.750Z") });
    const token = craft(
      {},
      { subject: "user-1", issuer: "arcula", audience: "arcula", expiresIn: 900 },
    );
    expect(tokens.verify(token)).toEqual({
      userId: "user-1",
      issuedAt: Date.parse("2026-01-01T00:00:00Z"),
    });
  });

  it("returns null for a token without an issue time", () => {
    const token = craft(
      {},
      { subject: "user-1", issuer: "arcula", audience: "arcula", noTimestamp: true },
    );
    expect(jwt.decode(token)).not.toHaveProperty("iat");
    expect(tokens.verify(token)).toBeNull();
  });

  it("returns null for a non-numeric issue time", () => {
    const spy = jest
      .spyOn(jwt, "verify")
      .mockImplementation(() => ({ sub: "user-1", iat: "yesterday" }) as never);
    expect(tokens.verify("whatever")).toBeNull();
    spy.mockRestore();
  });

  it("signs HS256 with the subject, issuer, audience and lifetime", () => {
    const { token } = tokens.sign("user-1");
    const decoded = jwt.decode(token, { complete: true })!;
    const payload = decoded.payload as jwt.JwtPayload;
    expect(decoded.header.alg).toBe("HS256");
    expect(payload.sub).toBe("user-1");
    expect(payload.iss).toBe("arcula");
    expect(payload.aud).toBe("arcula");
    expect(payload.exp! - payload.iat!).toBe(900);
  });

  it("returns null for an expired token", () => {
    jest.useFakeTimers({ now: new Date("2026-01-01T00:00:00Z") });
    const { token } = tokens.sign("user-1");
    jest.setSystemTime(new Date("2026-01-01T00:15:01Z"));
    expect(tokens.verify(token)).toBeNull();
  });

  it("returns null for a token signed with another secret", () => {
    const token = craft(
      {},
      { subject: "user-1", issuer: "arcula", audience: "arcula" },
      OTHER_SECRET,
    );
    expect(tokens.verify(token)).toBeNull();
  });

  it("returns null for an unsigned (alg none) token", () => {
    const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
    const now = Math.floor(Date.now() / 1000);
    const token = `${part({ alg: "none", typ: "JWT" })}.${part({
      sub: "user-1",
      iss: "arcula",
      aud: "arcula",
      iat: now,
      exp: now + 900,
    })}.`;
    expect(tokens.verify(token)).toBeNull();
  });

  it("returns null for a token signed with another HMAC algorithm", () => {
    const token = jwt.sign({}, SECRET, {
      algorithm: "HS512",
      subject: "user-1",
      issuer: "arcula",
      audience: "arcula",
    });
    expect(tokens.verify(token)).toBeNull();
  });

  it("returns null for a wrong issuer or audience", () => {
    expect(
      tokens.verify(craft({}, { subject: "u", issuer: "other", audience: "arcula" })),
    ).toBeNull();
    expect(
      tokens.verify(craft({}, { subject: "u", issuer: "arcula", audience: "other" })),
    ).toBeNull();
  });

  it("returns null for garbage", () => {
    expect(tokens.verify("not-a-jwt")).toBeNull();
    expect(tokens.verify("")).toBeNull();
  });

  it("returns null for a token without a subject", () => {
    expect(tokens.verify(craft({}, { issuer: "arcula", audience: "arcula" }))).toBeNull();
  });

  it("returns null for an empty or non-string subject", () => {
    expect(tokens.verify(craft({ sub: "" }, { issuer: "arcula", audience: "arcula" }))).toBeNull();
    expect(tokens.verify(craft({ sub: 42 }, { issuer: "arcula", audience: "arcula" }))).toBeNull();
  });

  it("returns null when the verified payload is a string", () => {
    const spy = jest.spyOn(jwt, "verify").mockImplementation(() => "plain" as never);
    expect(tokens.verify("whatever")).toBeNull();
    spy.mockRestore();
  });
});
