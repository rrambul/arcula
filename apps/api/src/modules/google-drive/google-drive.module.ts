import { Module } from "@nestjs/common";
import { UnitOfWorkModule } from "../../infrastructure/unit-of-work/unit-of-work.module";
import { DRIVE_CONNECTION_REPOSITORY } from "./domain/repositories/drive-connection.repository.interface";
import { DRIVE_MONTH_SHEET_REPOSITORY } from "./domain/repositories/drive-month-sheet.repository.interface";
import { DRIVE_SHEET_DAO } from "./application/daos/drive-sheet.dao.interface";
import { GOOGLE_DRIVE_GATEWAY } from "./domain/services/google-drive.gateway.interface";
import { DRIVE_SECRETS } from "./domain/services/drive-secrets.interface";
import { PrismaDriveConnectionRepository } from "./infrastructure/repositories/prisma-drive-connection.repository";
import { PrismaDriveMonthSheetRepository } from "./infrastructure/repositories/prisma-drive-month-sheet.repository";
import { PrismaDriveSheetDao } from "./infrastructure/daos/prisma-drive-sheet.dao";
import { GoogleApisDriveGateway } from "./infrastructure/services/google-apis-drive.gateway";
import { DriveCipher } from "./infrastructure/services/drive-cipher";
import { GetDriveStatusUseCase } from "./application/queries/get-drive-status.use-case";
import { GetDriveAuthUrlUseCase } from "./application/queries/get-drive-auth-url.use-case";
import { ConnectDriveUseCase } from "./application/commands/connect-drive.use-case";
import { UpdateDriveSettingsUseCase } from "./application/commands/update-drive-settings.use-case";
import { DisconnectDriveUseCase } from "./application/commands/disconnect-drive.use-case";
import { SyncDriveUseCase } from "./application/commands/sync-drive.use-case";
import { AutoSyncDriveUseCase } from "./application/commands/auto-sync-drive.use-case";
import { GoogleDriveController } from "./presentation/controllers/google-drive.controller";

@Module({
  imports: [UnitOfWorkModule],
  controllers: [GoogleDriveController],
  providers: [
    { provide: DRIVE_CONNECTION_REPOSITORY, useClass: PrismaDriveConnectionRepository },
    { provide: DRIVE_MONTH_SHEET_REPOSITORY, useClass: PrismaDriveMonthSheetRepository },
    { provide: DRIVE_SHEET_DAO, useClass: PrismaDriveSheetDao },
    { provide: GOOGLE_DRIVE_GATEWAY, useClass: GoogleApisDriveGateway },
    DriveCipher,
    { provide: DRIVE_SECRETS, useExisting: DriveCipher },
    GetDriveStatusUseCase,
    GetDriveAuthUrlUseCase,
    ConnectDriveUseCase,
    UpdateDriveSettingsUseCase,
    DisconnectDriveUseCase,
    SyncDriveUseCase,
    AutoSyncDriveUseCase,
  ],
  // Account deletion gives the Google access back before the rows cascade away.
  exports: [DisconnectDriveUseCase],
})
export class GoogleDriveModule {}
