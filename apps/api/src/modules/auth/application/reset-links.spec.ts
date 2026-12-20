import type { AuthConfig } from "../../../infrastructure/auth/auth-config";
import { ADMIN_RESET_TTL_MS, EMAILED_RESET_TTL_MS, ResetLinks } from "./reset-links";
import { hashToken } from "./tokens";

describe("ResetLinks", () => {
  let tokens: { create: jest.Mock };
  let links: ResetLinks;

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date("2026-03-01T12:00:00Z") });
    tokens = { create: jest.fn().mockResolvedValue(undefined) };
    links = new ResetLinks(
      tokens as any,
      { appUrl: "https://money.example.com" } as unknown as AuthConfig,
    );
  });

  afterEach(() => jest.useRealTimers());

  it("stores only the token hash and returns a link with the raw token", async () => {
    const link = await links.create("user-1", EMAILED_RESET_TTL_MS);

    const token = new URL(link.url).searchParams.get("token")!;
    expect(link.url).toBe(`https://money.example.com/update-password?token=${token}`);
    expect(tokens.create).toHaveBeenCalledWith({
      userId: "user-1",
      tokenHash: hashToken(token),
      expiresAt: new Date("2026-03-01T13:00:00Z"),
    });
    expect(link.expiresAt).toBe("2026-03-01T13:00:00.000Z");
  });

  it("uses the lifetime it is given", async () => {
    const link = await links.create("user-1", ADMIN_RESET_TTL_MS);
    expect(link.expiresAt).toBe("2026-03-02T12:00:00.000Z");
  });

  it("makes a different token each time", async () => {
    const a = await links.create("user-1", EMAILED_RESET_TTL_MS);
    const b = await links.create("user-1", EMAILED_RESET_TTL_MS);
    expect(a.url).not.toBe(b.url);
  });
});
