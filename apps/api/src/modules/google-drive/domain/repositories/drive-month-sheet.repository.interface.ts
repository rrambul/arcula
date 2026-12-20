import type { DriveMonthSheetEntity } from "../entities/drive-month-sheet.entity";

/** Month sheets belong to the connection they were written through. */
export interface IDriveMonthSheetRepository {
  findAllByConnectionId(connectionId: string): Promise<DriveMonthSheetEntity[]>;
  countByConnectionId(connectionId: string): Promise<number>;
  /**
   * One row per (user, month): writes the spreadsheet id and fingerprint,
   * creating the row on first use. Fails when the connection is gone.
   */
  save(data: {
    userId: string;
    connectionId: string;
    month: string;
    spreadsheetId: string;
    fingerprint: string;
    syncedAt: Date;
  }): Promise<void>;
  deleteAllByConnectionId(connectionId: string): Promise<void>;
}

export const DRIVE_MONTH_SHEET_REPOSITORY = Symbol("IDriveMonthSheetRepository");
