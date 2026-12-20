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
  update(id: string, data: UpdateProfileInput): Promise<ProfileRecord>;
  /**
   * Deletes the profile, and with it every row the user owns (Cascade). A
   * profile that is already gone is not an error, so a deletion can be retried.
   */
  delete(id: string): Promise<void>;
  /** Marks the account as being deleted. */
  markDeletionRequested(id: string, at: Date): Promise<void>;
  clearDeletionRequested(id: string): Promise<void>;
  /** Accounts marked for deletion before `before`: deletions that stopped between steps. */
  findDeletionRequestedBefore(before: Date): Promise<string[]>;
}

export const PROFILE_REPOSITORY = Symbol("IProfileRepository");
