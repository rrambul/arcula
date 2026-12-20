import { Inject, Injectable } from "@nestjs/common";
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
import { isDriveAvailable, toDriveStatus } from "../drive-status";

@Injectable()
export class GetDriveStatusUseCase {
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

  async execute(userId: string): Promise<GoogleDriveStatus> {
    if (!isDriveAvailable(this.gateway, this.secrets)) return toDriveStatus(false, null, 0);
    const connection = await this.connections.findByUserId(userId);
    const syncedMonths = connection ? await this.monthSheets.countByConnectionId(connection.id) : 0;
    return toDriveStatus(true, connection, syncedMonths);
  }
}
