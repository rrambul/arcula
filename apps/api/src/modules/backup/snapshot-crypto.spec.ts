import { randomBytes } from "crypto";
import {
  ENCRYPTED_SNAPSHOT_EXTENSION,
  PLAIN_SNAPSHOT_EXTENSION,
  decryptSnapshot,
  encryptSnapshot,
  isSnapshotName,
  parseEncryptionKey,
} from "./snapshot-crypto";

const KEY = randomBytes(32);

describe("snapshot-crypto", () => {
  describe("parseEncryptionKey", () => {
    it("returns null when unset or blank", () => {
      expect(parseEncryptionKey(undefined)).toBeNull();
      expect(parseEncryptionKey(null)).toBeNull();
      expect(parseEncryptionKey("")).toBeNull();
      expect(parseEncryptionKey("   ")).toBeNull();
    });

    it("accepts 64 hex characters", () => {
      const key = parseEncryptionKey(KEY.toString("hex"));
      expect(key).toEqual(KEY);
      expect(parseEncryptionKey(` ${KEY.toString("hex").toUpperCase()} `)).toEqual(KEY);
    });

    it("accepts standard base64 of 32 bytes", () => {
      expect(parseEncryptionKey(KEY.toString("base64"))).toEqual(KEY);
    });

    it("rejects keys of the wrong length or encoding", () => {
      expect(() => parseEncryptionKey("abc")).toThrow(/32-byte/);
      expect(() => parseEncryptionKey(randomBytes(16).toString("hex"))).toThrow(/32-byte/);
      expect(() => parseEncryptionKey(randomBytes(31).toString("base64"))).toThrow(/32-byte/);
      expect(() => parseEncryptionKey(randomBytes(33).toString("base64"))).toThrow(/32-byte/);
      expect(() => parseEncryptionKey("not base64 at all!!")).toThrow(/32-byte/);
    });
  });

  describe("encryptSnapshot / decryptSnapshot", () => {
    it("round-trips arbitrary bytes", () => {
      const plain = randomBytes(10_000);
      const payload = encryptSnapshot(plain, KEY);
      expect(payload.length).toBe(12 + 16 + plain.length);
      expect(payload.subarray(28).equals(plain)).toBe(false);
      expect(decryptSnapshot(payload, KEY)).toEqual(plain);
    });

    it("round-trips an empty buffer", () => {
      const payload = encryptSnapshot(Buffer.alloc(0), KEY);
      expect(payload.length).toBe(28);
      expect(decryptSnapshot(payload, KEY)).toEqual(Buffer.alloc(0));
    });

    it("uses a fresh IV per call", () => {
      const plain = Buffer.from("same input");
      const a = encryptSnapshot(plain, KEY);
      const b = encryptSnapshot(plain, KEY);
      expect(a.subarray(0, 12).equals(b.subarray(0, 12))).toBe(false);
      expect(a.equals(b)).toBe(false);
    });

    it("rejects the wrong key", () => {
      const payload = encryptSnapshot(Buffer.from("secret"), KEY);
      expect(() => decryptSnapshot(payload, randomBytes(32))).toThrow();
    });

    it("rejects a tampered ciphertext or tag", () => {
      const payload = encryptSnapshot(Buffer.from("secret data"), KEY);
      const flipBit = (buf: Buffer, index: number) => {
        const copy = Buffer.from(buf);
        copy.writeUInt8(copy.readUInt8(index) ^ 0x01, index);
        return copy;
      };
      expect(() => decryptSnapshot(flipBit(payload, payload.length - 1), KEY)).toThrow();
      expect(() => decryptSnapshot(flipBit(payload, 12), KEY)).toThrow();
    });

    it("rejects payloads too short to hold the header", () => {
      expect(() => decryptSnapshot(Buffer.alloc(10), KEY)).toThrow(/too short/);
    });

    it("rejects keys that are not 32 bytes", () => {
      expect(() => encryptSnapshot(Buffer.from("x"), randomBytes(16))).toThrow(/32 bytes/);
      expect(() => decryptSnapshot(Buffer.alloc(40), randomBytes(16))).toThrow(/32 bytes/);
    });
  });

  describe("isSnapshotName", () => {
    it("matches both plain and encrypted snapshot names", () => {
      expect(PLAIN_SNAPSHOT_EXTENSION).toBe(".json.gz");
      expect(ENCRYPTED_SNAPSHOT_EXTENSION).toBe(".json.gz.enc");
      expect(isSnapshotName("arcula-2026.json.gz")).toBe(true);
      expect(isSnapshotName("arcula-2026.json.gz.enc")).toBe(true);
      expect(isSnapshotName("arcula-2026.json")).toBe(false);
      expect(isSnapshotName("readme.txt")).toBe(false);
      expect(isSnapshotName("arcula.enc")).toBe(false);
    });
  });
});
