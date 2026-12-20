/** A stored proposal: a write the assistant wants to make, held until the user decides. */
export interface ProposedActionRecord {
  id: string;
  threadId?: string | null;
  kind: string;
  payload: unknown;
  preview: unknown;
  summary: string;
  status: string;
  destructive?: boolean;
  affectedCount: number | null;
  error: string | null;
  expiresAt: Date;
  createdAt: Date;
}

export interface NewProposedAction {
  userId: string;
  threadId: string | null;
  kind: string;
  payload: unknown;
  preview: unknown;
  summary: string;
  expiresAt: Date;
}

/**
 * The proposed_actions table. Every status change is a conditional update on
 * the row's current status, so two requests racing on one proposal can never
 * both win; the methods that change status say whether this call won. The
 * clock is passed in (`now`) so expiry is decided by the caller, in one place.
 */
export interface IProposedActionRepository {
  create(data: NewProposedAction): Promise<{ id: string; summary: string }>;
  /** PENDING proposals not yet expired at `now`, for the user or one of their threads. */
  countLive(userId: string, now: Date, threadId?: string): Promise<number>;
  /** PENDING proposals not yet expired at `now`, oldest first. */
  listLive(userId: string, now: Date, threadId?: string): Promise<ProposedActionRecord[]>;
  findOne(id: string, userId: string): Promise<ProposedActionRecord | null>;
  /** PENDING and unexpired -> EXECUTING. True only for the one caller that claimed it. */
  claim(id: string, userId: string, now: Date): Promise<boolean>;
  markConfirmed(
    id: string,
    userId: string,
    result: { resultId: string | null; affectedCount: number | null },
  ): Promise<ProposedActionRecord>;
  /** Records the failure and returns the row, or null when the user has no such row. */
  markFailed(id: string, userId: string, error: string): Promise<ProposedActionRecord | null>;
  /** PENDING -> REJECTED. True only when this call declined it. */
  reject(id: string, userId: string, now: Date): Promise<boolean>;
  /** Declines every PENDING proposal of a thread; returns how many. */
  rejectPendingForThread(userId: string, threadId: string, now: Date): Promise<number>;
  /** Every user's PENDING proposals that expired by `now` -> EXPIRED; returns how many. */
  expirePending(now: Date): Promise<number>;
  /** Every user's EXECUTING proposals claimed before `claimedBefore` -> FAILED; returns how many. */
  failExecuting(claimedBefore: Date, error: string): Promise<number>;
}

export const PROPOSED_ACTION_REPOSITORY = Symbol("IProposedActionRepository");
