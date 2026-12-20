import { randomBytes } from "crypto";
import { decryptAesGcm, encryptAesGcm, parseAes256Key } from "./aes-gcm";

const KEY = randomBytes(32);

describe("aes-gcm", () => {
  describe("parseAes256Key", () => {
    it("returns null when unset or blank", () => {
      expect(parseAes256Key(undefined, "SOME_KEY")).toBeNull();
      expect(parseAes256Key("  ", "SOME_KEY")).toBeNull();
    });

    it("accepts hex and base64", () => {
      expect(parseAes256Key(KEY.toString("hex"), "SOME_KEY")).toEqual(KEY);
      expect(parseAes256Key(KEY.toString("base64"), "SOME_KEY")).toEqual(KEY);
    });

    it("names the variable when the key is malformed", () => {
      expect(() => parseAes256Key("abc", "GOOGLE_TOKEN_ENCRYPTION_KEY")).toThrow(
        /^GOOGLE_TOKEN_ENCRYPTION_KEY must be a 32-byte key/,
      );
    });
  });

  describe("encryptAesGcm / decryptAesGcm", () => {
    it("round-trips and uses a fresh IV per call", () => {
      const plain = Buffer.from("refresh-token");
      const a = encryptAesGcm(plain, KEY);
      const b = encryptAesGcm(plain, KEY);
      expect(a.equals(b)).toBe(false);
      expect(decryptAesGcm(a, KEY)).toEqual(plain);
      expect(decryptAesGcm(b, KEY)).toEqual(plain);
    });

    it("rejects the wrong key, short payloads and short keys", () => {
      const payload = encryptAesGcm(Buffer.from("secret"), KEY);
      expect(() => decryptAesGcm(payload, randomBytes(32))).toThrow();
      expect(() => decryptAesGcm(Buffer.alloc(10), KEY)).toThrow(/too short/);
      expect(() => encryptAesGcm(Buffer.from("x"), randomBytes(16))).toThrow(/32 bytes/);
    });
  });
});
