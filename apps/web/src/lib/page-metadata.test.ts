import { describe, it, expect, vi } from "vitest";
import { pageMetadata } from "./page-metadata";

vi.mock("next-intl/server", () => ({
  getTranslations: vi.fn(async (namespace: string) => (key: string) => `${namespace}.${key}`),
}));

describe("pageMetadata", () => {
  it("titles the page from the nav namespace", async () => {
    await expect(pageMetadata("transactions")()).resolves.toEqual({ title: "nav.transactions" });
  });

  it("takes another namespace when the sidebar has no name for the page", async () => {
    await expect(pageMetadata("title", "admin")()).resolves.toEqual({ title: "admin.title" });
  });
});
