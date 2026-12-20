import { createHash } from "crypto";
import { UserThrottlerGuard } from "./user-throttler.guard";

/** Exposes the protected tracker without a Nest container. */
class TestGuard extends UserThrottlerGuard {
  tracker(req: Record<string, unknown>) {
    return this.getTracker(req);
  }
}

function makeGuard() {
  // ThrottlerGuard's constructor only stores its arguments; onModuleInit (not
  // called here) is what reads them.
  return new TestGuard({ throttlers: [] }, {} as any, {} as any);
}

describe("UserThrottlerGuard", () => {
  it("keys authenticated requests by a sha256 of the bearer token", async () => {
    const guard = makeGuard();
    const tracker = await guard.tracker({
      ip: "1.2.3.4",
      userId: "u1",
      headers: { authorization: "Bearer secret-token" },
    });

    const expected = createHash("sha256").update("secret-token").digest("hex");
    expect(tracker).toBe(`u:${expected}`);
    expect(tracker).not.toContain("secret-token");
  });

  it("gives different tokens different buckets and the same token the same bucket", async () => {
    const guard = makeGuard();
    const as = (ip: string, token: string) =>
      guard.tracker({ ip, userId: "u1", headers: { authorization: `Bearer ${token}` } });
    const a1 = await as("1.1.1.1", "aaa");
    const a2 = await as("9.9.9.9", "aaa");
    const b = await as("1.1.1.1", "bbb");

    expect(a1).toBe(a2);
    expect(a1).not.toBe(b);
  });

  it("falls back to the request ip when there is no bearer token", async () => {
    const guard = makeGuard();
    expect(await guard.tracker({ ip: "1.2.3.4", headers: {} })).toBe("ip:1.2.3.4");
    expect(await guard.tracker({ ip: "1.2.3.4", headers: { authorization: "Basic abc" } })).toBe(
      "ip:1.2.3.4",
    );
    expect(await guard.tracker({ ip: "1.2.3.4", headers: { authorization: "Bearer " } })).toBe(
      "ip:1.2.3.4",
    );
    expect(await guard.tracker({ ip: "1.2.3.4" })).toBe("ip:1.2.3.4");
  });

  it("keys an unauthenticated request by ip even when it carries a bearer header", async () => {
    const guard = makeGuard();
    expect(
      await guard.tracker({ ip: "1.2.3.4", headers: { authorization: "Bearer made-up" } }),
    ).toBe("ip:1.2.3.4");
  });

  it.each(["bearer secret-token", "BEARER secret-token", "Bearer  secret-token "])(
    "reads the token whatever the scheme's case or spacing (%p)",
    async (authorization) => {
      const guard = makeGuard();
      const expected = createHash("sha256").update("secret-token").digest("hex");
      expect(await guard.tracker({ ip: "1.2.3.4", userId: "u1", headers: { authorization } })).toBe(
        `u:${expected}`,
      );
    },
  );

  it("falls back to the ip for a header with more than one token", async () => {
    const guard = makeGuard();
    expect(
      await guard.tracker({
        ip: "1.2.3.4",
        userId: "u1",
        headers: { authorization: "Bearer a b" },
      }),
    ).toBe("ip:1.2.3.4");
  });

  it("never returns an empty tracker when the ip is unknown", async () => {
    const guard = makeGuard();
    expect(await guard.tracker({ headers: {} })).toBe("ip:unknown");
  });
});
