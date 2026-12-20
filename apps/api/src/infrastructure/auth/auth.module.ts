import { Global, Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { AuthConfig } from "./auth-config";
import { AccessTokens } from "./access-tokens";
import { ActiveUsers } from "./active-users";
import { JwtAuthGuard } from "./jwt-auth.guard";
import { UserThrottlerGuard } from "../throttling/user-throttler.guard";

@Global()
@Module({
  providers: [
    AuthConfig,
    AccessTokens,
    ActiveUsers,
    // Order matters: Nest runs global guards in the order they are provided.
    // The auth guard sets req.userId first, so the throttler counts a signed-in
    // caller per session and everyone else per address.
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: UserThrottlerGuard,
    },
  ],
  exports: [AuthConfig, AccessTokens, ActiveUsers],
})
export class AuthModule {}
