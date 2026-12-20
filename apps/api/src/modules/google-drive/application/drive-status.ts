import { ServiceUnavailableException } from "@nestjs/common";
import type { GoogleDriveStatus } from "@arcula/shared-types";
import type { DriveConnectionEntity } from "../domain/entities/drive-connection.entity";
import type { IGoogleDriveGateway } from "../domain/services/google-drive.gateway.interface";
import type { IDriveSecrets } from "../domain/services/drive-secrets.interface";

export function isDriveAvailable(gateway: IGoogleDriveGateway, secrets: IDriveSecrets): boolean {
  return gateway.isConfigured() && secrets.isConfigured();
}

/** Like the AI endpoints: a server without the Google client configured answers 503. */
export function assertDriveAvailable(gateway: IGoogleDriveGateway, secrets: IDriveSecrets): void {
  if (!isDriveAvailable(gateway, secrets)) {
    throw new ServiceUnavailableException("Google Drive sync is not configured on this server");
  }
}

export function toDriveStatus(
  available: boolean,
  connection: DriveConnectionEntity | null,
  syncedMonths: number,
): GoogleDriveStatus {
  return {
    available,
    connected: connection !== null,
    googleEmail: connection?.googleEmail ?? null,
    autoSync: connection?.autoSync ?? true,
    status: connection?.status ?? null,
    lastSyncedAt: connection?.lastSyncedAt?.toISOString() ?? null,
    lastError: connection?.lastError ?? null,
    folderUrl: connection?.folderId
      ? `https://drive.google.com/drive/folders/${encodeURIComponent(connection.folderId)}`
      : null,
    syncedMonths,
  };
}
