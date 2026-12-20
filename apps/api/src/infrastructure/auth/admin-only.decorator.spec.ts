import { AdminOnly, IS_ADMIN_ONLY_KEY } from "./admin-only.decorator";

describe("AdminOnly", () => {
  it("marks the handler as admin-only", () => {
    class Target {
      @AdminOnly()
      handler(): void {}
    }
    const metadata: unknown = Reflect.getMetadata(IS_ADMIN_ONLY_KEY, Target.prototype.handler);
    expect(metadata).toBe(true);
  });
});
