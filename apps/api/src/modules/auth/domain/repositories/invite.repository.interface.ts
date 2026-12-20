import type { UserRole } from "@arcula/shared-types";

export interface InviteRecord {
  id: string;
  email: string | null;
  role: UserRole;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

export interface NewInvite {
  email: string | null;
  tokenHash: string;
  role: UserRole;
  expiresAt: Date;
  createdById: string;
}

export interface IInviteRepository {
  create(data: NewInvite): Promise<InviteRecord>;
  /**
   * Marks the invite used and returns it, in one conditional update: one invite
   * makes one account. Null for an unknown, used or expired invite.
   */
  consume(tokenHash: string, now: Date): Promise<InviteRecord | null>;
  /** True when the token names an invite that is neither used nor expired. Changes nothing. */
  isUsable(tokenHash: string, now: Date): Promise<boolean>;
  /** Invites that are neither used nor expired, newest first. */
  listPending(now: Date): Promise<InviteRecord[]>;
  /** False when no such invite exists. */
  delete(id: string): Promise<boolean>;
  /** Deletes the pending invites a user made: a demoted or disabled admin's invites die with their role. */
  deletePendingCreatedBy(userId: string): Promise<void>;
  /** Removes invites that expired before `before`. Returns how many. */
  purge(before: Date): Promise<number>;
}

export const INVITE_REPOSITORY = Symbol("IInviteRepository");
