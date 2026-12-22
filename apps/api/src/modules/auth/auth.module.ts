import { Module } from "@nestjs/common";
import { UnitOfWorkModule } from "../../infrastructure/unit-of-work/unit-of-work.module";
import { AuthController } from "./presentation/controllers/auth.controller";
import { AdminController } from "./presentation/controllers/admin.controller";
import { ProfileModule } from "../profile/profile.module";
import { ListUsersUseCase } from "./application/admin/list-users.use-case";
import { UpdateUserUseCase } from "./application/admin/update-user.use-case";
import { DeleteUserUseCase } from "./application/admin/delete-user.use-case";
import { CreateResetLinkUseCase } from "./application/admin/create-reset-link.use-case";
import { InvitesUseCase } from "./application/admin/invites.use-case";
import { InstanceSettingsUseCase } from "./application/admin/instance-settings.use-case";
import { USER_REPOSITORY } from "./domain/repositories/user.repository.interface";
import { REFRESH_TOKEN_REPOSITORY } from "./domain/repositories/refresh-token.repository.interface";
import { PASSWORD_RESET_TOKEN_REPOSITORY } from "./domain/repositories/password-reset-token.repository.interface";
import { INVITE_REPOSITORY } from "./domain/repositories/invite.repository.interface";
import { INSTANCE_SETTINGS_REPOSITORY } from "./domain/repositories/instance-settings.repository.interface";
import { PASSWORD_HASHER } from "./application/ports/password-hasher.interface";
import { MAILER } from "./application/ports/mailer.interface";
import { PrismaUserRepository } from "./infrastructure/repositories/prisma-user.repository";
import { PrismaRefreshTokenRepository } from "./infrastructure/repositories/prisma-refresh-token.repository";
import { PrismaPasswordResetTokenRepository } from "./infrastructure/repositories/prisma-password-reset-token.repository";
import { PrismaInviteRepository } from "./infrastructure/repositories/prisma-invite.repository";
import { PrismaInstanceSettingsRepository } from "./infrastructure/repositories/prisma-instance-settings.repository";
import { Argon2PasswordHasher } from "./infrastructure/services/argon2-password-hasher";
import { SmtpMailer } from "./infrastructure/services/smtp-mailer";
import { SessionIssuer } from "./application/session-issuer";
import { ResetLinks } from "./application/reset-links";
import { LoginAttempts } from "./application/login-attempts";
import { SetupCode } from "./application/setup-code";
import { GetAuthStatusUseCase } from "./application/queries/get-auth-status.use-case";
import { GetMeUseCase } from "./application/queries/get-me.use-case";
import { ListSessionsUseCase } from "./application/queries/list-sessions.use-case";
import { SetupUseCase } from "./application/commands/setup.use-case";
import { SignupUseCase } from "./application/commands/signup.use-case";
import { LoginUseCase } from "./application/commands/login.use-case";
import { RefreshSessionUseCase } from "./application/commands/refresh-session.use-case";
import { LogoutUseCase } from "./application/commands/logout.use-case";
import { ChangePasswordUseCase } from "./application/commands/change-password.use-case";
import { RequestPasswordResetUseCase } from "./application/commands/request-password-reset.use-case";
import { ConfirmPasswordResetUseCase } from "./application/commands/confirm-password-reset.use-case";
import { RevokeSessionUseCase } from "./application/commands/revoke-session.use-case";
import { RevokeOtherSessionsUseCase } from "./application/commands/revoke-other-sessions.use-case";
import { PurgeExpiredTokensUseCase } from "./application/commands/purge-expired-tokens.use-case";

/**
 * Sign-in for the install: accounts, sessions, password resets, and (for the
 * admin) users and invites. The global guard and token signing live in
 * `infrastructure/auth`, which every module shares.
 */
@Module({
  imports: [UnitOfWorkModule, ProfileModule],
  controllers: [AuthController, AdminController],
  providers: [
    { provide: USER_REPOSITORY, useClass: PrismaUserRepository },
    { provide: REFRESH_TOKEN_REPOSITORY, useClass: PrismaRefreshTokenRepository },
    { provide: PASSWORD_RESET_TOKEN_REPOSITORY, useClass: PrismaPasswordResetTokenRepository },
    { provide: INVITE_REPOSITORY, useClass: PrismaInviteRepository },
    { provide: INSTANCE_SETTINGS_REPOSITORY, useClass: PrismaInstanceSettingsRepository },
    { provide: PASSWORD_HASHER, useClass: Argon2PasswordHasher },
    { provide: MAILER, useClass: SmtpMailer },
    SessionIssuer,
    ResetLinks,
    LoginAttempts,
    SetupCode,
    GetAuthStatusUseCase,
    GetMeUseCase,
    ListSessionsUseCase,
    SetupUseCase,
    SignupUseCase,
    LoginUseCase,
    RefreshSessionUseCase,
    LogoutUseCase,
    ChangePasswordUseCase,
    RequestPasswordResetUseCase,
    ConfirmPasswordResetUseCase,
    RevokeSessionUseCase,
    RevokeOtherSessionsUseCase,
    PurgeExpiredTokensUseCase,
    ListUsersUseCase,
    UpdateUserUseCase,
    DeleteUserUseCase,
    CreateResetLinkUseCase,
    InvitesUseCase,
    InstanceSettingsUseCase,
  ],
  exports: [ResetLinks, USER_REPOSITORY],
})
export class AuthFeatureModule {}
