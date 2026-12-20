import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import type { ConnectGoogleDriveInput } from "@arcula/shared-validators";
import type { GoogleDriveStatus } from "@arcula/shared-types";
import type { AppLocale } from "../../../../shared/domain/locale";
import {
  UNIT_OF_WORK,
  type IUnitOfWork,
} from "../../../../infrastructure/unit-of-work/unit-of-work";
import {
  DRIVE_CONNECTION_REPOSITORY,
  type IDriveConnectionRepository,
} from "../../domain/repositories/drive-connection.repository.interface";
import {
  DRIVE_MONTH_SHEET_REPOSITORY,
  type IDriveMonthSheetRepository,
} from "../../domain/repositories/drive-month-sheet.repository.interface";
import {
  GOOGLE_DRIVE_GATEWAY,
  GoogleGrantError,
  type IGoogleDriveGateway,
} from "../../domain/services/google-drive.gateway.interface";
import { DRIVE_SECRETS, type IDriveSecrets } from "../../domain/services/drive-secrets.interface";
import { assertDriveAvailable, toDriveStatus } from "../drive-status";

/**
 * Finishes the OAuth flow: checks the state, trades the code for a refresh
 * token and stores it. Syncing is a separate call, so this answers quickly.
 */
@Injectable()
export class ConnectDriveUseCase {
  constructor(
    @Inject(DRIVE_CONNECTION_REPOSITORY)
    private readonly connections: IDriveConnectionRepository,
    @Inject(DRIVE_MONTH_SHEET_REPOSITORY)
    private readonly monthSheets: IDriveMonthSheetRepository,
    @Inject(GOOGLE_DRIVE_GATEWAY)
    private readonly gateway: IGoogleDriveGateway,
    @Inject(UNIT_OF_WORK)
    private readonly uow: IUnitOfWork,
    @Inject(DRIVE_SECRETS)
    private readonly secrets: IDriveSecrets,
  ) {}

  async execute(
    userId: string,
    input: ConnectGoogleDriveInput,
    locale: AppLocale,
    now: Date,
  ): Promise<GoogleDriveStatus> {
    assertDriveAvailable(this.gateway, this.secrets);
    if (!this.secrets.verifyState(input.state, userId, now)) {
      throw new BadRequestException(
        "The Google authorization expired or was started by another account. Try again.",
      );
    }

    let grant;
    try {
      grant = await this.gateway.exchangeCode(input.code);
    } catch (error) {
      if (error instanceof GoogleGrantError) throw new BadRequestException(error.message);
      throw error;
    }

    const existing = await this.connections.findByUserId(userId);
    const sameAccount = existing?.googleEmail === grant.email;
    // For the same Google account the old token is not revoked: that would
    // revoke the whole grant, the new token included. Another account's grant
    // is given back, once the new connection is stored.
    const replacedToken =
      existing && !sameAccount ? await this.connections.findRefreshToken(existing.id) : null;

    const connection = await this.uow.run(async () => {
      // Another account starts a new connection: the old one goes, and its
      // month sheets with it, since the new account's Drive can't reach them.
      // A sync still running for the old connection can't save onto this one.
      if (existing && !sameAccount) await this.connections.delete(userId);
      return this.connections.save({
        userId,
        googleEmail: grant.email,
        refreshToken: grant.refreshToken,
        locale,
        folderId: sameAccount ? existing.folderId : null,
      });
    });

    if (replacedToken) await this.gateway.revoke(replacedToken);

    const syncedMonths = sameAccount
      ? await this.monthSheets.countByConnectionId(connection.id)
      : 0;
    return toDriveStatus(true, connection, syncedMonths);
  }
}
