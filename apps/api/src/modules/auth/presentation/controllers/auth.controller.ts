import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import type { Request, Response } from "express";
import type { AuthSession, AuthStatus, AuthUser, SessionInfo } from "@arcula/shared-types";
import {
  changePasswordSchema,
  confirmPasswordResetSchema,
  loginSchema,
  requestPasswordResetSchema,
  setupSchema,
  signupSchema,
  type ChangePasswordInput,
  type ConfirmPasswordResetInput,
  type LoginInput,
  type RequestPasswordResetInput,
  type SetupInput,
  type SignupInput,
} from "@arcula/shared-validators";
import { Public } from "../../../../infrastructure/auth/public.decorator";
import { CurrentUserId } from "../../../../infrastructure/auth/current-user.decorator";
import { AuthConfig } from "../../../../infrastructure/auth/auth-config";
import { SameOriginGuard } from "../../../../infrastructure/auth/same-origin.guard";
import { ZodValidationPipe } from "../../../../infrastructure/pipes/zod-validation.pipe";
import { normalizeLocale } from "../../../../infrastructure/i18n/locale";
import type { IssuedSession } from "../../application/session-issuer";
import { GetAuthStatusUseCase } from "../../application/queries/get-auth-status.use-case";
import { GetMeUseCase } from "../../application/queries/get-me.use-case";
import { ListSessionsUseCase } from "../../application/queries/list-sessions.use-case";
import { SetupUseCase } from "../../application/commands/setup.use-case";
import { SignupUseCase } from "../../application/commands/signup.use-case";
import { LoginUseCase } from "../../application/commands/login.use-case";
import {
  RefreshSessionUseCase,
  SessionEndedException,
} from "../../application/commands/refresh-session.use-case";
import { LogoutUseCase } from "../../application/commands/logout.use-case";
import { ChangePasswordUseCase } from "../../application/commands/change-password.use-case";
import { RequestPasswordResetUseCase } from "../../application/commands/request-password-reset.use-case";
import { ConfirmPasswordResetUseCase } from "../../application/commands/confirm-password-reset.use-case";
import { RevokeSessionUseCase } from "../../application/commands/revoke-session.use-case";
import { RevokeOtherSessionsUseCase } from "../../application/commands/revoke-other-sessions.use-case";
import { clearRefreshCookie, readRefreshCookie, setRefreshCookie } from "../refresh-cookie";

/** Password guessing: 5 tries a minute per address on every route that checks a secret. */
const CREDENTIAL_LIMIT = { short: { limit: 5, ttl: 1000 }, medium: { limit: 5, ttl: 60_000 } };
/** A page load refreshes once per tab; this leaves room for a household behind one address. */
const REFRESH_LIMIT = { short: { limit: 10, ttl: 1000 }, medium: { limit: 60, ttl: 60_000 } };

/** Every route here can read or set the refresh cookie, so other sites are refused. */
@UseGuards(SameOriginGuard)
@Controller("auth")
export class AuthController {
  constructor(
    private readonly config: AuthConfig,
    private readonly getStatus: GetAuthStatusUseCase,
    private readonly getMe: GetMeUseCase,
    private readonly listSessions: ListSessionsUseCase,
    private readonly setup: SetupUseCase,
    private readonly signup: SignupUseCase,
    private readonly login: LoginUseCase,
    private readonly refreshSession: RefreshSessionUseCase,
    private readonly logout: LogoutUseCase,
    private readonly changePassword: ChangePasswordUseCase,
    private readonly requestReset: RequestPasswordResetUseCase,
    private readonly confirmReset: ConfirmPasswordResetUseCase,
    private readonly revokeSession: RevokeSessionUseCase,
    private readonly revokeOtherSessions: RevokeOtherSessionsUseCase,
  ) {}

  @Public()
  @Get("setup")
  status(): Promise<AuthStatus> {
    return this.getStatus.execute();
  }

  @Public()
  @Throttle(CREDENTIAL_LIMIT)
  @Post("setup")
  async createAdmin(
    @Body(new ZodValidationPipe(setupSchema)) body: SetupInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSession> {
    return this.respond(res, await this.setup.execute(body, userAgentOf(req)));
  }

  @Public()
  @Throttle(CREDENTIAL_LIMIT)
  @Post("signup")
  async createAccount(
    @Body(new ZodValidationPipe(signupSchema)) body: SignupInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSession> {
    return this.respond(res, await this.signup.execute(body, userAgentOf(req)));
  }

  @Public()
  @Throttle(CREDENTIAL_LIMIT)
  @Post("login")
  @HttpCode(HttpStatus.OK)
  async signIn(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSession> {
    return this.respond(res, await this.login.execute(body, userAgentOf(req)));
  }

  @Public()
  @Throttle(REFRESH_LIMIT)
  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSession> {
    try {
      return this.respond(
        res,
        await this.refreshSession.execute(readRefreshCookie(req), userAgentOf(req)),
      );
    } catch (error) {
      // A cookie that no longer works is dropped, so the next page load goes to
      // /login. After a race the browser already holds the newer cookie, and
      // after a server failure (a busy database answers 503) the old one is
      // still valid: keep it, so the browser can retry.
      if (error instanceof SessionEndedException) {
        clearRefreshCookie(res, this.config.secureCookies);
      }
      throw error;
    }
  }

  @Public()
  @Post("logout")
  @HttpCode(HttpStatus.NO_CONTENT)
  async signOut(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.logout.execute(readRefreshCookie(req));
    clearRefreshCookie(res, this.config.secureCookies);
  }

  @Get("me")
  me(@CurrentUserId() userId: string): Promise<AuthUser> {
    return this.getMe.execute(userId);
  }

  @Throttle(CREDENTIAL_LIMIT)
  @Post("password")
  @HttpCode(HttpStatus.NO_CONTENT)
  updatePassword(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(changePasswordSchema)) body: ChangePasswordInput,
    @Req() req: Request,
  ): Promise<void> {
    return this.changePassword.execute(userId, body, readRefreshCookie(req));
  }

  @Public()
  @Throttle(CREDENTIAL_LIMIT)
  @Post("reset/request")
  @HttpCode(HttpStatus.NO_CONTENT)
  requestPasswordReset(
    @Body(new ZodValidationPipe(requestPasswordResetSchema)) body: RequestPasswordResetInput,
    @Query("locale") locale?: string,
  ): void {
    this.requestReset.execute(body.email, normalizeLocale(locale));
  }

  @Public()
  @Throttle(CREDENTIAL_LIMIT)
  @Post("reset/confirm")
  @HttpCode(HttpStatus.NO_CONTENT)
  confirmPasswordReset(
    @Body(new ZodValidationPipe(confirmPasswordResetSchema)) body: ConfirmPasswordResetInput,
  ): Promise<void> {
    return this.confirmReset.execute(body);
  }

  @Get("sessions")
  sessions(@CurrentUserId() userId: string, @Req() req: Request): Promise<SessionInfo[]> {
    return this.listSessions.execute(userId, readRefreshCookie(req));
  }

  /** Signs out every other device; the session of this request's cookie stays. */
  @Delete("sessions")
  @HttpCode(HttpStatus.NO_CONTENT)
  endOtherSessions(@CurrentUserId() userId: string, @Req() req: Request): Promise<void> {
    return this.revokeOtherSessions.execute(userId, readRefreshCookie(req));
  }

  @Delete("sessions/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  endSession(
    @CurrentUserId() userId: string,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.revokeSession.execute(userId, id);
  }

  private respond(res: Response, issued: IssuedSession): AuthSession {
    setRefreshCookie(res, issued.refreshToken, issued.refreshExpiresAt, this.config.secureCookies);
    return issued.session;
  }
}

function userAgentOf(req: Request): string | null {
  const value = req.headers["user-agent"];
  return typeof value === "string" && value !== "" ? value : null;
}
