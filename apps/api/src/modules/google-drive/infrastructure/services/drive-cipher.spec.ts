import { randomBytes } from "crypto";
import { DriveCipher, OAUTH_STATE_TTL_MS } from "./drive-cipher";

const configWith = (key: string | undefined) => ({ get: jest.fn(() => key) }) as any;

describe("DriveCipher", () => {
  const now = new Date("2026-10-29T12:00:00.000Z");
  const cipher = new DriveCipher(configWith(randomBytes(32).toString("hex")));

  it("is not configured without a key, and refuses to encrypt", () => {
    const off = new DriveCipher(configWith(undefined));
    expect(off.isConfigured()).toBe(false);
    expect(() => off.encryptToken("t")).toThrow(/GOOGLE_TOKEN_ENCRYPTION_KEY is not set/);
  });

  it("refuses to boot with a malformed key", () => {
    expect(() => new DriveCipher(configWith("short"))).toThrow(
      /GOOGLE_TOKEN_ENCRYPTION_KEY must be/,
    );
  });

  it("round-trips a refresh token and never stores it as plaintext", () => {
    const stored = cipher.encryptToken("1//refresh-token");
    expect(stored).not.toContain("refresh-token");
    expect(cipher.decryptToken(stored)).toBe("1//refresh-token");
  });

  it("accepts its own state for the same user before it expires", () => {
    const state = cipher.createState("user-1", now);
    expect(
      cipher.verifyState(state, "user-1", new Date(now.getTime() + OAUTH_STATE_TTL_MS - 1)),
    ).toBe(true);
  });

  it("rejects a state for another user, an expired one, a tampered one and garbage", () => {
    const state = cipher.createState("user-1", now);
    expect(cipher.verifyState(state, "user-2", now)).toBe(false);
    expect(cipher.verifyState(state, "user-1", new Date(now.getTime() + OAUTH_STATE_TTL_MS))).toBe(
      false,
    );
    const tampered = state.slice(0, -2) + (state.endsWith("A") ? "BB" : "AA");
    expect(cipher.verifyState(tampered, "user-1", now)).toBe(false);
    expect(cipher.verifyState("not-a-state", "user-1", now)).toBe(false);
  });

  it("rejects a state made with another key", () => {
    const other = new DriveCipher(configWith(randomBytes(32).toString("hex")));
    expect(cipher.verifyState(other.createState("user-1", now), "user-1", now)).toBe(false);
  });
});
