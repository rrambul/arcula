import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { exchangeCodeForSession } = vi.hoisted(() => ({ exchangeCodeForSession: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { exchangeCodeForSession } }),
}));

import { GET } from "./route";

const call = async (query: string) =>
  (await GET(new NextRequest(`http://localhost:3000/auth/callback?${query}`))).headers.get(
    "location",
  );

describe("GET /auth/callback", () => {
  beforeEach(() => exchangeCodeForSession.mockReset());

  it("opens the session and goes to next", async () => {
    exchangeCodeForSession.mockResolvedValue({ error: null });
    expect(await call("code=abc&next=/update-password")).toBe(
      "http://localhost:3000/update-password",
    );
    expect(exchangeCodeForSession).toHaveBeenCalledWith("abc");
  });

  it("sends a failed reset link to the expired reset-link notice", async () => {
    exchangeCodeForSession.mockResolvedValue({ error: { code: "otp_expired" } });
    expect(await call("code=abc&next=/update-password")).toBe(
      "http://localhost:3000/forgot-password?error=invalid_link",
    );
  });

  it("sends a failed sign-up confirmation to the sign-in confirmation notice", async () => {
    exchangeCodeForSession.mockResolvedValue({ error: { code: "otp_expired" } });
    expect(await call("code=abc")).toBe("http://localhost:3000/login?error=confirmation_failed");
    expect(await call("error=access_denied&error_code=otp_expired")).toBe(
      "http://localhost:3000/login?error=confirmation_failed",
    );
  });
});
