import { Inject, Injectable } from "@nestjs/common";
import { SignupMode, type AuthStatus } from "@arcula/shared-types";
import {
  USER_REPOSITORY,
  type IUserRepository,
} from "../../domain/repositories/user.repository.interface";
import {
  INSTANCE_SETTINGS_REPOSITORY,
  type IInstanceSettingsRepository,
} from "../../domain/repositories/instance-settings.repository.interface";
import { MAILER, type IMailer } from "../ports/mailer.interface";

@Injectable()
export class GetAuthStatusUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: IUserRepository,
    @Inject(INSTANCE_SETTINGS_REPOSITORY) private readonly settings: IInstanceSettingsRepository,
    @Inject(MAILER) private readonly mailer: IMailer,
  ) {}

  async execute(): Promise<AuthStatus> {
    const [userCount, settings] = await Promise.all([this.users.count(), this.settings.get()]);
    return {
      needsSetup: userCount === 0,
      signupOpen: settings.signupMode === SignupMode.OPEN,
      emailEnabled: this.mailer.enabled,
    };
  }
}
