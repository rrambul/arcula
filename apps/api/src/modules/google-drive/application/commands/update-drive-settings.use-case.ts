import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { UpdateGoogleDriveInput } from "@arcula/shared-validators";
import type { GoogleDriveStatus } from "@arcula/shared-types";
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
  type IGoogleDriveGateway,
} from "../../domain/services/google-drive.gateway.interface";
import { DRIVE_SECRETS, type IDriveSecrets } from "../../domain/services/drive-secrets.interface";
import { assertDriveAvailable, toDriveStatus } from "../drive-status";

@Injectable()
export class UpdateDriveSettingsUseCase {
  constructor(
    @Inject(DRIVE_CONNECTION_REPOSITORY)
    private readonly connections: IDriveConnectionRepository,
    @Inject(DRIVE_MONTH_SHEET_REPOSITORY)
    private readonly monthSheets: IDriveMonthSheetRepository,
    @Inject(GOOGLE_DRIVE_GATEWAY)
    private readonly gateway: IGoogleDriveGateway,
    @Inject(DRIVE_SECRETS)
    private readonly secrets: IDriveSecrets,
  ) {}

  async execute(userId: string, input: UpdateGoogleDriveInput): Promise<GoogleDriveStatus> {
    assertDriveAvailable(this.gateway, this.secrets);
    const existing = await this.connections.findByUserId(userId);
    if (!existing) throw new NotFoundException("Google Drive is not connected");

    const connection = await this.connections.update(userId, { autoSync: input.autoSync });
    if (!connection) throw new NotFoundException("Google Drive is not connected");
    return toDriveStatus(
      true,
      connection,
      await this.monthSheets.countByConnectionId(connection.id),
    );
  }
}
