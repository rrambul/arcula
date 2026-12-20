import { APP_GUARD } from "@nestjs/core";
import { UserThrottlerGuard } from "../throttling/user-throttler.guard";
import { AuthModule } from "./auth.module";
import { JwtAuthGuard } from "./jwt-auth.guard";

describe("AuthModule", () => {
  it("runs the auth guard before the throttler, so a signed-in caller is counted per session", () => {
    const providers = Reflect.getMetadata("providers", AuthModule) as unknown[];
    const guards = providers
      .filter(
        (p): p is { provide: unknown; useClass: unknown } =>
          typeof p === "object" && p !== null && "provide" in p && p.provide === APP_GUARD,
      )
      .map((p) => p.useClass);
    // Nest runs global guards in the order they are provided.
    expect(guards).toEqual([JwtAuthGuard, UserThrottlerGuard]);
  });
});
