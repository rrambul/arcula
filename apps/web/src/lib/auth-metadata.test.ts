import { describe, it, expect, vi } from "vitest";
import { authMetadata } from "./auth-metadata";

vi.mock("next-intl/server", () => ({
  getTranslations: vi.fn(async (namespace: string) => (key: string) => `${namespace}.${key}`),
}));

describe("authMetadata", () => {
  it("titles the route from the auth namespace", async () => {
    await expect(authMetadata("metaSignIn")()).resolves.toEqual({ title: "auth.metaSignIn" });
  });
});
