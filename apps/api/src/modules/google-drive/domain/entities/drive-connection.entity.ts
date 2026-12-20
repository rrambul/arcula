import type { AppLocale } from "../../../../shared/domain/locale";

export type DriveConnectionStatus = "ACTIVE" | "REVOKED";

/**
 * The connection without its refresh token: only a sync or a disconnect needs
 * the token, and they read it on their own (`findRefreshToken`), so a token
 * that can't be decrypted never breaks the status or the settings.
 */
export interface DriveConnectionProps {
  id: string;
  userId: string;
  googleEmail: string;
  folderId: string | null;
  autoSync: boolean;
  locale: AppLocale;
  status: DriveConnectionStatus;
  lastSyncedAt: Date | null;
  lastError: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class DriveConnectionEntity {
  constructor(private readonly props: DriveConnectionProps) {}

  get id() {
    return this.props.id;
  }
  get userId() {
    return this.props.userId;
  }
  get googleEmail() {
    return this.props.googleEmail;
  }
  get folderId() {
    return this.props.folderId;
  }
  get autoSync() {
    return this.props.autoSync;
  }
  get locale() {
    return this.props.locale;
  }
  get status() {
    return this.props.status;
  }
  get lastSyncedAt() {
    return this.props.lastSyncedAt;
  }
  get lastError() {
    return this.props.lastError;
  }

  toPlain(): DriveConnectionProps {
    return { ...this.props };
  }
}
