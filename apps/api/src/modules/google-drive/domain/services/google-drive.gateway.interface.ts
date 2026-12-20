import type { AppLocale } from "../../../../shared/domain/locale";

/** One cell of a month sheet. `null` leaves the cell empty. */
export type SheetCell =
  | { kind: "text"; value: string }
  | { kind: "money"; value: number }
  /** A calendar date, YYYY-MM-DD. */
  | { kind: "date"; value: string }
  | null;

/** A month's spreadsheet content, independent of the Sheets API's request shapes. */
export interface SheetContent {
  locale: AppLocale;
  tabTitle: string;
  header: string[];
  rows: SheetCell[][];
  /** The bold totals line under the rows. */
  footer: SheetCell[];
}

export interface GoogleGrant {
  refreshToken: string;
  email: string;
}

/** Google refused the refresh token: the user removed the app's access, or the grant expired. */
export class GoogleAccessRevokedError extends Error {
  constructor() {
    super("Google refused the stored access");
    this.name = "GoogleAccessRevokedError";
  }
}

/**
 * The file is gone (deleted for good), the app can no longer see it, or the
 * synced first tab was deleted from it.
 */
export class GoogleFileNotFoundError extends Error {
  constructor(fileId: string) {
    super(`Google Drive file ${fileId} was not found`);
    this.name = "GoogleFileNotFoundError";
  }
}

/** Google asked us to slow down (HTTP 429). The work left waits for the next run. */
export class GoogleRateLimitError extends Error {
  constructor() {
    super("Google Drive rate limit reached");
    this.name = "GoogleRateLimitError";
  }
}

/** The OAuth exchange failed: a bad or reused code, or the user unticked the Drive permission. */
export class GoogleGrantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GoogleGrantError";
  }
}

/**
 * Google OAuth, Drive and Sheets, as the sync needs them. Every call that
 * touches files takes an access token from `getAccessToken`.
 */
export interface IGoogleDriveGateway {
  /** False when the OAuth client id, secret or redirect URI is not configured. */
  isConfigured(): boolean;
  buildAuthUrl(state: string): string;
  /** Throws GoogleGrantError when Google rejects the code or the Drive scope was not granted. */
  exchangeCode(code: string): Promise<GoogleGrant>;
  /** Throws GoogleAccessRevokedError when the refresh token no longer works. */
  getAccessToken(refreshToken: string): Promise<string>;
  /** Best effort: never throws. */
  revoke(refreshToken: string): Promise<void>;
  /**
   * Returns `folderId` when that folder still exists outside the trash,
   * otherwise creates a new folder called `name` and returns its id.
   */
  ensureFolder(accessToken: string, folderId: string | null, name: string): Promise<string>;
  createSpreadsheet(accessToken: string, name: string, folderId: string): Promise<string>;
  /**
   * Ids of the app's spreadsheets that sit in the trash. Sheets still accepts
   * writes to a trashed file, so this is the only way to notice one.
   */
  listTrashedSpreadsheets(accessToken: string): Promise<Set<string>>;
  /** Replaces the first tab's content. Throws GoogleFileNotFoundError when the spreadsheet is gone. */
  writeSheet(accessToken: string, spreadsheetId: string, content: SheetContent): Promise<void>;
}

export const GOOGLE_DRIVE_GATEWAY = Symbol("IGoogleDriveGateway");
