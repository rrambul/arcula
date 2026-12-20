import { Global, Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { AuthConfig } from "./auth-config";
import { AccessTokens } from "./access-tokens";
import { ActiveUsers } from "./active-users";
import { JwtAuthGuard } from "./jwt-auth.guard";

@Global()
@Module({
  providers: [
    AuthConfig,
    AccessTokens,
    ActiveUsers,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
  exports: [AuthConfig, AccessTokens, ActiveUsers],
})
export class AuthModule {}
