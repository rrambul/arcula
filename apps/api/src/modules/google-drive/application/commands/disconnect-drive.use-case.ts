import { Inject, Injectable } from "@nestjs/common";
import {
  DRIVE_CONNECTION_REPOSITORY,
  type IDriveConnectionRepository,
} from "../../domain/repositories/drive-connection.repository.interface";
import {
  GOOGLE_DRIVE_GATEWAY,
  type IGoogleDriveGateway,
} from "../../domain/services/google-drive.gateway.interface";
import { DRIVE_SECRETS, type IDriveSecrets } from "../../domain/services/drive-secrets.interface";
import { isDriveAvailable } from "../drive-status";

/**
 * Stops the sync and gives the access back to Google. The spreadsheets stay
 * in the user's Drive; connecting again starts a new folder. Disconnecting a
 * user with no connection is not an error, so account deletion can call it
 * unconditionally.
 */
@Injectable()
export class DisconnectDriveUseCase {
  constructor(
    @Inject(DRIVE_CONNECTION_REPOSITORY)
    private readonly connections: IDriveConnectionRepository,
    @Inject(GOOGLE_DRIVE_GATEWAY)
    private readonly gateway: IGoogleDriveGateway,
    @Inject(DRIVE_SECRETS)
    private readonly secrets: IDriveSecrets,
  ) {}

  async execute(userId: string): Promise<void> {
    // With the Google client or the key gone from the server, the token can't
    // be revoked; the row still goes, so the user is disconnected.
    if (!isDriveAvailable(this.gateway, this.secrets)) {
      await this.connections.delete(userId);
      return;
    }

    const connection = await this.connections.findByUserId(userId);
    if (!connection) return;

    // Null when it can't be decrypted: the row still goes, unrevoked.
    const refreshToken = await this.connections.findRefreshToken(connection.id);
    // Deleting the connection cascades its month sheets.
    await this.connections.delete(userId);
    // After the row is gone, so a failed revoke can't leave a connection the
    // user asked to remove.
    if (refreshToken) await this.gateway.revoke(refreshToken);
  }
}
