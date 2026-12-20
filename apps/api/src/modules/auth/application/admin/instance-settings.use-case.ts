import { Inject, Injectable } from "@nestjs/common";
import type { InstanceSettingsInfo } from "@arcula/shared-types";
import type { UpdateInstanceSettingsInput } from "@arcula/shared-validators";
import {
  INSTANCE_SETTINGS_REPOSITORY,
  type IInstanceSettingsRepository,
} from "../../domain/repositories/instance-settings.repository.interface";

@Injectable()
export class InstanceSettingsUseCase {
  constructor(
    @Inject(INSTANCE_SETTINGS_REPOSITORY) private readonly settings: IInstanceSettingsRepository,
  ) {}

  get(): Promise<InstanceSettingsInfo> {
    return this.settings.get();
  }

  update(input: UpdateInstanceSettingsInput): Promise<InstanceSettingsInfo> {
    return this.settings.setSignupMode(input.signupMode);
  }
}
