// Resolution target for `expo-secure-store` under Vitest (see vitest.config.ts).
// The real package is native-only; vitest.setup.ts mocks this module, and the
// session-storage test overrides it with an in-memory store.
export const AFTER_FIRST_UNLOCK = "AFTER_FIRST_UNLOCK";
export async function getItemAsync(): Promise<string | null> {
  return null;
}
export async function setItemAsync(): Promise<void> {}
export async function deleteItemAsync(): Promise<void> {}
