import { beforeEach, describe, expect, it, vi } from "vitest";

const { secure, legacy } = vi.hoisted(() => ({
  secure: new Map<string, string>(),
  legacy: new Map<string, string>(),
}));

vi.mock("expo-secure-store", () => ({
  AFTER_FIRST_UNLOCK: "AFTER_FIRST_UNLOCK",
  getItemAsync: vi.fn(async (key: string) => secure.get(key) ?? null),
  setItemAsync: vi.fn(async (key: string, value: string) => {
    secure.set(key, value);
  }),
  deleteItemAsync: vi.fn(async (key: string) => {
    secure.delete(key);
  }),
}));

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: vi.fn(async (key: string) => legacy.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => {
      legacy.set(key, value);
    }),
    removeItem: vi.fn(async (key: string) => {
      legacy.delete(key);
    }),
  },
}));

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import {
  CHUNK_BYTES,
  resetMigrationState,
  secureSessionStorage,
  splitIntoChunks,
} from "./secure-session-storage";

const KEY = "sb-project-auth-token";

function utf8Bytes(s: string): number {
  return new TextEncoder().encode(s).length;
}

beforeEach(() => {
  vi.clearAllMocks();
  secure.clear();
  legacy.clear();
  resetMigrationState();
});

describe("splitIntoChunks", () => {
  it("returns a single empty chunk for an empty string", () => {
    expect(splitIntoChunks("")).toEqual([""]);
  });

  it("keeps a value that fits in one chunk", () => {
    expect(splitIntoChunks("abc", 10)).toEqual(["abc"]);
  });

  it("splits exactly at the byte boundary", () => {
    expect(splitIntoChunks("a".repeat(10), 10)).toEqual(["a".repeat(10)]);
    expect(splitIntoChunks("a".repeat(11), 10)).toEqual(["a".repeat(10), "a"]);
    expect(splitIntoChunks("a".repeat(25), 10)).toEqual(["a".repeat(10), "a".repeat(10), "aaaaa"]);
  });

  it("counts multi-byte characters by their UTF-8 size and never splits one", () => {
    // "é" is 2 bytes, "日" is 3, the emoji is 4.
    const value = "éé日日😀";
    const chunks = splitIntoChunks(value, 4);
    expect(chunks).toEqual(["éé", "日", "日", "😀"]);
    for (const chunk of chunks) expect(utf8Bytes(chunk)).toBeLessThanOrEqual(4);
    expect(chunks.join("")).toBe(value);
  });

  it("defaults to chunks under SecureStore's 2048-byte limit", () => {
    const chunks = splitIntoChunks("x".repeat(CHUNK_BYTES * 3 + 1));
    expect(chunks).toHaveLength(4);
    for (const chunk of chunks) expect(utf8Bytes(chunk)).toBeLessThanOrEqual(CHUNK_BYTES);
  });
});

describe("secureSessionStorage", () => {
  it("returns null for a key that was never written", async () => {
    await expect(secureSessionStorage.getItem(KEY)).resolves.toBeNull();
  });

  it("round-trips a short value through a manifest and one chunk", async () => {
    await secureSessionStorage.setItem(KEY, "hello");
    expect(secure.get(KEY)).toBe("1");
    expect(secure.get(`${KEY}.0`)).toBe("hello");
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(`${KEY}.0`, "hello", {
      keychainAccessible: "AFTER_FIRST_UNLOCK",
    });
    await expect(secureSessionStorage.getItem(KEY)).resolves.toBe("hello");
  });

  it("round-trips a session-sized value across several chunks", async () => {
    const session = JSON.stringify({
      access_token: "a".repeat(3000),
      refresh_token: "r".repeat(100),
      user: { email: "josé@example.com", name: "João" },
    });
    await secureSessionStorage.setItem(KEY, session);
    const count = Number(secure.get(KEY));
    expect(count).toBe(Math.ceil(utf8Bytes(session) / CHUNK_BYTES));
    for (let i = 0; i < count; i += 1) {
      expect(utf8Bytes(secure.get(`${KEY}.${i}`) ?? "")).toBeLessThanOrEqual(CHUNK_BYTES);
    }
    expect(secure.has(`${KEY}.${count}`)).toBe(false);
    await expect(secureSessionStorage.getItem(KEY)).resolves.toBe(session);
  });

  it("drops leftover chunks when a shorter value overwrites a longer one", async () => {
    await secureSessionStorage.setItem(KEY, "x".repeat(CHUNK_BYTES * 3));
    expect(secure.get(KEY)).toBe("3");
    await secureSessionStorage.setItem(KEY, "short");
    expect(secure.get(KEY)).toBe("1");
    expect(secure.has(`${KEY}.1`)).toBe(false);
    expect(secure.has(`${KEY}.2`)).toBe(false);
    await expect(secureSessionStorage.getItem(KEY)).resolves.toBe("short");
  });

  it("removeItem deletes the manifest and every chunk", async () => {
    await secureSessionStorage.setItem(KEY, "x".repeat(CHUNK_BYTES * 2 + 5));
    expect(secure.size).toBe(4);
    await secureSessionStorage.removeItem(KEY);
    expect(secure.size).toBe(0);
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(KEY);
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(`${KEY}.0`);
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(`${KEY}.2`);
    expect(AsyncStorage.removeItem).toHaveBeenCalledWith(KEY);
    await expect(secureSessionStorage.getItem(KEY)).resolves.toBeNull();
  });

  it("removeItem is a no-op for a key that was never written", async () => {
    await secureSessionStorage.removeItem(KEY);
    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  });

  it("treats a torn write (missing chunk) as no value", async () => {
    secure.set(KEY, "2");
    secure.set(`${KEY}.0`, "only-half");
    await expect(secureSessionStorage.getItem(KEY)).resolves.toBeNull();
  });

  it("treats a corrupt manifest as no value and does not throw", async () => {
    secure.set(KEY, "not-a-number");
    await expect(secureSessionStorage.getItem(KEY)).resolves.toBeNull();
  });

  it("returns null and warns when the keychain throws", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.mocked(SecureStore.getItemAsync).mockRejectedValueOnce(new Error("keychain locked"));
    await expect(secureSessionStorage.getItem(KEY)).resolves.toBeNull();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  describe("migration from AsyncStorage", () => {
    it("moves a legacy value into SecureStore and deletes the plain-text copy", async () => {
      const old = JSON.stringify({ access_token: "legacy".repeat(500) });
      legacy.set(KEY, old);

      await expect(secureSessionStorage.getItem(KEY)).resolves.toBe(old);
      expect(legacy.has(KEY)).toBe(false);
      expect(AsyncStorage.removeItem).toHaveBeenCalledWith(KEY);
      expect(Number(secure.get(KEY))).toBeGreaterThan(1);

      // Subsequent reads come from SecureStore alone.
      vi.mocked(AsyncStorage.getItem).mockClear();
      await expect(secureSessionStorage.getItem(KEY)).resolves.toBe(old);
      expect(AsyncStorage.getItem).not.toHaveBeenCalled();
    });

    it("checks AsyncStorage only once per key when there is nothing to migrate", async () => {
      await expect(secureSessionStorage.getItem(KEY)).resolves.toBeNull();
      await expect(secureSessionStorage.getItem(KEY)).resolves.toBeNull();
      expect(AsyncStorage.getItem).toHaveBeenCalledTimes(1);
    });

    it("does not consult AsyncStorage when SecureStore already has the value", async () => {
      legacy.set(KEY, "stale-legacy");
      await secureSessionStorage.setItem(KEY, "fresh");
      await expect(secureSessionStorage.getItem(KEY)).resolves.toBe("fresh");
      expect(AsyncStorage.getItem).not.toHaveBeenCalled();
    });

    it("does not migrate after the key was explicitly removed", async () => {
      await secureSessionStorage.removeItem(KEY);
      legacy.set(KEY, "ghost");
      await expect(secureSessionStorage.getItem(KEY)).resolves.toBeNull();
      expect(AsyncStorage.getItem).not.toHaveBeenCalled();
    });
  });
});
