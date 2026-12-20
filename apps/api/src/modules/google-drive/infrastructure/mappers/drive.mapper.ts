import type {
  DriveMonthSheet as PrismaDriveMonthSheet,
  GoogleDriveConnection as PrismaGoogleDriveConnection,
} from "@arcula/database";
import { normalizeLocale } from "../../../../infrastructure/i18n/locale";
import { DriveConnectionEntity } from "../../domain/entities/drive-connection.entity";
import { DriveMonthSheetEntity } from "../../domain/entities/drive-month-sheet.entity";

export const DriveMapper = {
  /** The refresh token stays out: see `IDriveConnectionRepository.findRefreshToken`. */
  connectionToDomain: (raw: PrismaGoogleDriveConnection): DriveConnectionEntity => {
    return new DriveConnectionEntity({
      id: raw.id,
      userId: raw.userId,
      googleEmail: raw.googleEmail,
      folderId: raw.folderId,
      autoSync: raw.autoSync,
      locale: normalizeLocale(raw.locale),
      status: raw.status,
      lastSyncedAt: raw.lastSyncedAt,
      lastError: raw.lastError,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    });
  },

  monthSheetToDomain: (raw: PrismaDriveMonthSheet): DriveMonthSheetEntity => {
    return new DriveMonthSheetEntity({
      id: raw.id,
      userId: raw.userId,
      connectionId: raw.connectionId,
      month: raw.month,
      spreadsheetId: raw.spreadsheetId,
      fingerprint: raw.fingerprint,
      syncedAt: raw.syncedAt,
    });
  },
};
