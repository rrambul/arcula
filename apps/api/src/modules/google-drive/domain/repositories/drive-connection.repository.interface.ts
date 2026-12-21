import type { AppLocale } from "../../../../shared/domain/locale";
import type { DriveConnectionEntity } from "../entities/drive-connection.entity";

export interface IDriveConnectionRepository {
  findByUserId(userId: string): Promise<DriveConnectionEntity | null>;
  /**
   * The connection's refresh token, decrypted. Null when the connection is
   * gone or its token can't be decrypted (the encryption key changed).
   */
  findRefreshToken(connectionId: string): Promise<string | null>;
  /**
   * Creates the user's connection or replaces its credentials. Either way it
   * comes out ACTIVE with no error recorded.
   */
  save(data: {
    userId: string;
    googleEmail: string;
    refreshToken: string;
    locale: AppLocale;
    folderId: string | null;
  }): Promise<DriveConnectionEntity>;
  update(userId: string, data: { autoSync: boolean }): Promise<DriveConnectionEntity | null>;
  /**
   * Sync bookkeeping for one connection. A no-op once that connection is
   * gone (the user disconnected, or connected another account, mid-run), so
   * a stale run can neither fail on it nor write onto the new connection.
   */
  record(
    connectionId: string,
    data: Partial<{
      folderId: string;
      status: "REVOKED";
      lastSyncedAt: Date;
      lastError: string | null;
    }>,
  ): Promise<void>;
  /** Deletes the connection and, by cascade, its month sheets. No-op when there is none. */
  delete(userId: string): Promise<void>;
  /** Users whose sheets the cron keeps up to date: ACTIVE with autoSync on. */
  findAutoSyncUserIds(): Promise<string[]>;
  /**
   * Takes the user's sync lock until `until`, unless another sync holds an
   * unexpired one. One conditional update, so of two callers racing for the
   * same user exactly one gets `true`. Only an ACTIVE connection can be
   * claimed.
   */
  claimSync(userId: string, now: Date, until: Date): Promise<boolean>;
  /**
   * Frees the lock taken with `until`. A lock that expired and was claimed
   * since belongs to another sync and is left alone.
   */
  releaseSync(userId: string, until: Date): Promise<void>;
}

export const DRIVE_CONNECTION_REPOSITORY = Symbol("IDriveConnectionRepository");
