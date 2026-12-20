import { Body, Controller, Delete, Get, HttpCode, Patch, Post, Query } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import {
  connectGoogleDriveSchema,
  updateGoogleDriveSchema,
  type ConnectGoogleDriveInput,
  type UpdateGoogleDriveInput,
} from "@arcula/shared-validators";
import { CurrentUserId } from "../../../../infrastructure/auth/current-user.decorator";
import { ZodValidationPipe } from "../../../../infrastructure/pipes/zod-validation.pipe";
import { normalizeLocale } from "../../../../infrastructure/i18n/locale";
import { GetDriveStatusUseCase } from "../../application/queries/get-drive-status.use-case";
import { GetDriveAuthUrlUseCase } from "../../application/queries/get-drive-auth-url.use-case";
import { ConnectDriveUseCase } from "../../application/commands/connect-drive.use-case";
import { UpdateDriveSettingsUseCase } from "../../application/commands/update-drive-settings.use-case";
import { DisconnectDriveUseCase } from "../../application/commands/disconnect-drive.use-case";
import { SyncDriveUseCase } from "../../application/commands/sync-drive.use-case";

@Controller("google-drive")
export class GoogleDriveController {
  constructor(
    private readonly getStatus: GetDriveStatusUseCase,
    private readonly getAuthUrl: GetDriveAuthUrlUseCase,
    private readonly connectDrive: ConnectDriveUseCase,
    private readonly updateSettings: UpdateDriveSettingsUseCase,
    private readonly disconnectDrive: DisconnectDriveUseCase,
    private readonly syncDrive: SyncDriveUseCase,
  ) {}

  @Get()
  status(@CurrentUserId() userId: string) {
    return this.getStatus.execute(userId);
  }

  @Get("auth-url")
  authUrl(@CurrentUserId() userId: string) {
    return this.getAuthUrl.execute(userId, new Date());
  }

  // `?locale=` sets the language of the sheet headers and labels.
  @Post("connect")
  @HttpCode(200)
  @Throttle({ medium: { limit: 10, ttl: 60_000 } })
  connect(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(connectGoogleDriveSchema)) body: ConnectGoogleDriveInput,
    @Query("locale") locale?: string,
  ) {
    return this.connectDrive.execute(userId, body, normalizeLocale(locale), new Date());
  }

  @Patch()
  update(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(updateGoogleDriveSchema)) body: UpdateGoogleDriveInput,
  ) {
    return this.updateSettings.execute(userId, body);
  }

  @Delete()
  @HttpCode(204)
  async disconnect(@CurrentUserId() userId: string) {
    await this.disconnectDrive.execute(userId);
  }

  @Post("sync")
  @HttpCode(200)
  @Throttle({ short: { limit: 1, ttl: 2000 }, medium: { limit: 10, ttl: 60_000 } })
  sync(@CurrentUserId() userId: string) {
    return this.syncDrive.execute(userId, new Date());
  }
}
