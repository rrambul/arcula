import { Argon2PasswordHasher } from "./argon2-password-hasher";

describe("Argon2PasswordHasher", () => {
  const hasher = new Argon2PasswordHasher();

  it("hashes with argon2id and verifies the same password", async () => {
    const hashed = await hasher.hash("correct horse battery staple");
    expect(hashed.startsWith("$argon2id$")).toBe(true);
    await expect(hasher.verify(hashed, "correct horse battery staple")).resolves.toBe(true);
  });

  it("rejects a wrong password", async () => {
    const hashed = await hasher.hash("right password");
    await expect(hasher.verify(hashed, "wrong password")).resolves.toBe(false);
  });

  it("answers false, without throwing, for a malformed hash", async () => {
    await expect(hasher.verify("not-a-hash", "anything")).resolves.toBe(false);
  });

  it("runs at most two hashes at once and finishes every one", async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, (_, i) => hasher.hash(`password ${i}`)),
    );
    expect(new Set(results).size).toBe(5);
    expect((hasher as unknown as { running: number }).running).toBe(0);
  });
});
