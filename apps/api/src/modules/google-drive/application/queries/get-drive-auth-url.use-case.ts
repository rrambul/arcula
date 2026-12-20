import { Inject, Injectable } from "@nestjs/common";
import {
  GOOGLE_DRIVE_GATEWAY,
  type IGoogleDriveGateway,
} from "../../domain/services/google-drive.gateway.interface";
import { DRIVE_SECRETS, type IDriveSecrets } from "../../domain/services/drive-secrets.interface";
import { assertDriveAvailable } from "../drive-status";

/** The Google consent URL that starts a connection, carrying a state bound to this user. */
@Injectable()
export class GetDriveAuthUrlUseCase {
  constructor(
    @Inject(GOOGLE_DRIVE_GATEWAY)
    private readonly gateway: IGoogleDriveGateway,
    @Inject(DRIVE_SECRETS)
    private readonly secrets: IDriveSecrets,
  ) {}

  execute(userId: string, now: Date): { url: string } {
    assertDriveAvailable(this.gateway, this.secrets);
    return { url: this.gateway.buildAuthUrl(this.secrets.createState(userId, now)) };
  }
}
