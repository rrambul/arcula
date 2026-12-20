import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";

/**
 * Supabase session storage backed by the device keychain / keystore.
 *
 * SecureStore refuses values over 2048 bytes and a Supabase session (two JWTs
 * plus the user record) is well past that, so every value is split into
 * chunks of at most `CHUNK_BYTES` UTF-8 bytes stored as `key.0`, `key.1`, …
 * with the chunk count stored under `key` itself as the manifest.
 *
 * The session used to live in AsyncStorage (plain-text on disk). The first
 * read of a key that has no manifest yet looks there and, if the old value is
 * still around, moves it into SecureStore and deletes the plain-text copy.
 */

/** Keep each chunk comfortably under SecureStore's 2048-byte ceiling. */
export const CHUNK_BYTES = 2000;

const writeOptions: SecureStore.SecureStoreOptions = {
  // Readable after the first unlock following a reboot, which is what the
  // background token refresh needs; never leaves the device via backups.
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
};

function chunkKey(key: string, index: number): string {
  return `${key}.${index}`;
}

function utf8Length(char: string): number {
  const cp = char.codePointAt(0) ?? 0;
  if (cp < 0x80) return 1;
  if (cp < 0x800) return 2;
  if (cp < 0x10000) return 3;
  return 4;
}

/** Splits `value` into pieces whose UTF-8 encoding is at most `maxBytes` long. */
export function splitIntoChunks(value: string, maxBytes: number = CHUNK_BYTES): string[] {
  if (value.length === 0) return [""];
  const chunks: string[] = [];
  let current = "";
  let currentBytes = 0;
  for (const char of value) {
    const bytes = utf8Length(char);
    if (currentBytes + bytes > maxBytes) {
      chunks.push(current);
      current = "";
      currentBytes = 0;
    }
    current += char;
    currentBytes += bytes;
  }
  chunks.push(current);
  return chunks;
}

async function readChunkCount(key: string): Promise<number | null> {
  const manifest = await SecureStore.getItemAsync(key);
  if (manifest === null) return null;
  const count = Number(manifest);
  return Number.isInteger(count) && count >= 0 ? count : null;
}

async function readChunks(key: string, count: number): Promise<string | null> {
  const parts: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const part = await SecureStore.getItemAsync(chunkKey(key, i));
    // A missing chunk means a torn write; treat the whole value as absent
    // rather than hand Supabase a truncated session.
    if (part === null) return null;
    parts.push(part);
  }
  return parts.join("");
}

async function deleteChunks(key: string, count: number): Promise<void> {
  for (let i = 0; i < count; i += 1) {
    await SecureStore.deleteItemAsync(chunkKey(key, i));
  }
}

async function writeChunked(key: string, value: string): Promise<void> {
  const previousCount = (await readChunkCount(key)) ?? 0;
  const chunks = splitIntoChunks(value);
  for (let i = 0; i < chunks.length; i += 1) {
    await SecureStore.setItemAsync(chunkKey(key, i), chunks[i] ?? "", writeOptions);
  }
  // Manifest last, so a crash mid-write leaves the previous manifest (and the
  // chunks it points at, which we only clear below) intact.
  await SecureStore.setItemAsync(key, String(chunks.length), writeOptions);
  if (previousCount > chunks.length) {
    for (let i = chunks.length; i < previousCount; i += 1) {
      await SecureStore.deleteItemAsync(chunkKey(key, i));
    }
  }
}

async function removeChunked(key: string): Promise<void> {
  const count = await readChunkCount(key);
  if (count === null) return;
  await SecureStore.deleteItemAsync(key);
  await deleteChunks(key, count);
}

/** Keys whose AsyncStorage leftovers have already been checked this process. */
const migrationChecked = new Set<string>();

/**
 * Moves a value the old AsyncStorage-backed client left behind into
 * SecureStore. Returns the migrated value, or null when there was nothing.
 */
async function migrateFromAsyncStorage(key: string): Promise<string | null> {
  if (migrationChecked.has(key)) return null;
  migrationChecked.add(key);
  const legacy = await AsyncStorage.getItem(key);
  if (legacy === null) return null;
  await writeChunked(key, legacy);
  await AsyncStorage.removeItem(key);
  return legacy;
}

/** Forgets which keys were already checked for migration. Tests only. */
export function resetMigrationState(): void {
  migrationChecked.clear();
}

export const secureSessionStorage = {
  async getItem(key: string): Promise<string | null> {
    try {
      const count = await readChunkCount(key);
      if (count === null) return await migrateFromAsyncStorage(key);
      return await readChunks(key, count);
    } catch (error) {
      // A keychain hiccup should read as "signed out", not crash the app.
      console.warn("[arcula] secure session read failed", error);
      return null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    migrationChecked.add(key);
    await writeChunked(key, value);
  },

  async removeItem(key: string): Promise<void> {
    migrationChecked.add(key);
    await removeChunked(key);
    // Make sure a stale plain-text copy can't resurrect the session.
    await AsyncStorage.removeItem(key);
  },
};
