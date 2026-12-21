import type { UpdateProfileInput } from "@arcula/shared-validators";

export interface ProfileRecord {
  id: string;
  displayName: string;
  currency: string;
  onboardedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface IProfileRepository {
  findById(id: string): Promise<ProfileRecord | null>;
  update(id: string, data: UpdateProfileInput): Promise<ProfileRecord | null>;
}

export const PROFILE_REPOSITORY = Symbol("IProfileRepository");
