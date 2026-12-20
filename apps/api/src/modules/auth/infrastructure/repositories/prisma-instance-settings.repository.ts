import { Injectable } from "@nestjs/common";
import type { SignupMode } from "@arcula/shared-types";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import { SIGNUP_MODE_FROM_DB } from "../../../../infrastructure/prisma/enum-mapping";
import type {
  IInstanceSettingsRepository,
  InstanceSettingsRecord,
} from "../../domain/repositories/instance-settings.repository.interface";

/** The settings table holds one row. */
const ROW_ID = 1;

@Injectable()
export class PrismaInstanceSettingsRepository implements IInstanceSettingsRepository {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async get(): Promise<InstanceSettingsRecord> {
    const row = await this.uow.client.instanceSettings.findUnique({ where: { id: ROW_ID } });
    // No row yet: the column defaults are the settings.
    return { signupMode: SIGNUP_MODE_FROM_DB[row?.signupMode ?? "INVITE_ONLY"] };
  }

  async setSignupMode(mode: SignupMode): Promise<InstanceSettingsRecord> {
    const row = await this.uow.client.instanceSettings.upsert({
      where: { id: ROW_ID },
      create: { id: ROW_ID, signupMode: mode },
      update: { signupMode: mode },
    });
    return { signupMode: SIGNUP_MODE_FROM_DB[row.signupMode] };
  }
}
