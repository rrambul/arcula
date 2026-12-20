import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { LoggingModule } from "../infrastructure/logging/logging.module";
import { PrismaModule } from "../infrastructure/prisma/prisma.module";
import { UnitOfWorkModule } from "../infrastructure/unit-of-work/unit-of-work.module";
import { AuthConfig } from "../infrastructure/auth/auth-config";
import { ResetLinks } from "../modules/auth/application/reset-links";
import { USER_REPOSITORY } from "../modules/auth/domain/repositories/user.repository.interface";
import { PASSWORD_RESET_TOKEN_REPOSITORY } from "../modules/auth/domain/repositories/password-reset-token.repository.interface";
import { PrismaUserRepository } from "../modules/auth/infrastructure/repositories/prisma-user.repository";
import { PrismaPasswordResetTokenRepository } from "../modules/auth/infrastructure/repositories/prisma-password-reset-token.repository";

/** Only what the reset command needs: no HTTP server, no cron jobs, no outside services. */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    LoggingModule,
    PrismaModule,
    UnitOfWorkModule,
  ],
  providers: [
    AuthConfig,
    ResetLinks,
    { provide: USER_REPOSITORY, useClass: PrismaUserRepository },
    { provide: PASSWORD_RESET_TOKEN_REPOSITORY, useClass: PrismaPasswordResetTokenRepository },
  ],
})
export class ResetPasswordCliModule {}
