import type { SignupMode } from "@arcula/shared-types";

export interface InstanceSettingsRecord {
  signupMode: SignupMode;
}

export interface IInstanceSettingsRepository {
  /** The install's settings; the defaults when none were saved. */
  get(): Promise<InstanceSettingsRecord>;
  setSignupMode(mode: SignupMode): Promise<InstanceSettingsRecord>;
}

export const INSTANCE_SETTINGS_REPOSITORY = Symbol("IInstanceSettingsRepository");
