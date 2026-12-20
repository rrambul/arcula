import { Inject, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import type { ProposedAction } from "@arcula/shared-types";
import {
  PROPOSED_ACTION_REPOSITORY,
  type IProposedActionRepository,
  type ProposedActionRecord,
} from "../../domain/repositories/proposed-action.repository.interface";
import { getAction } from "./action-registry";
import { ACTION_DEPS, ProposalError, type ActionDeps } from "./proposal-types";

/** How long an approval stays offerable. Short, because the world moves under it. */
export const PROPOSAL_TTL_MS = 30 * 60 * 1000;

/**
 * Live proposals a user may hold at once. Capping the durable stock rather than
 * per-turn matters: a per-turn cap bounds nothing, since N turns accumulate
 * N x cap confirmable writes.
 */
export const MAX_PENDING_PER_USER = 10;
/** Live proposals one conversation may hold, so a single thread cannot flood the card list. */
export const MAX_PENDING_PER_THREAD = 3;

export type ProposalRecord = ProposedActionRecord;

@Injectable()
export class ProposalService {
  private readonly logger = new Logger(ProposalService.name);

  constructor(
    @Inject(PROPOSED_ACTION_REPOSITORY) private readonly proposals: IProposedActionRepository,
    // What the action registry resolves, renders and executes with; the chat
    // module assembles the bundle.
    @Inject(ACTION_DEPS) private readonly deps: ActionDeps,
  ) {}

  /**
   * Records what the assistant wants to do. Nothing is written to the user's
   * finances here — only a PENDING row the user can later approve.
   */
  async propose(
    userId: string,
    threadId: string | null,
    kind: string,
    args: Record<string, unknown>,
    locale: string,
  ): Promise<{ id: string; summary: string }> {
    const action = getAction(kind);
    if (!action) throw new ProposalError(`Unknown action "${kind}"`);

    await this.assertCapacity(userId, threadId);

    const { payload, writeCount } = await action.resolve(userId, args, this.deps);
    const rendered = await action.render(userId, payload, this.deps, locale);

    return this.proposals.create({
      userId,
      threadId,
      kind,
      payload,
      preview: {
        fields: rendered.fields,
        fingerprint: rendered.fingerprint,
        destructive: action.destructive,
        writeCount,
      },
      summary: rendered.summary.slice(0, 300),
      expiresAt: new Date(Date.now() + PROPOSAL_TTL_MS),
    });
  }

  private async assertCapacity(userId: string, threadId: string | null): Promise<void> {
    const now = new Date();

    const perUser = await this.proposals.countLive(userId, now);
    if (perUser >= MAX_PENDING_PER_USER) {
      throw new ProposalError(
        `The user already has ${perUser} actions waiting for approval. Ask them to confirm or dismiss those first.`,
      );
    }
    if (threadId) {
      const perThread = await this.proposals.countLive(userId, now, threadId);
      if (perThread >= MAX_PENDING_PER_THREAD) {
        throw new ProposalError(
          `This conversation already has ${perThread} actions waiting for approval. Ask the user to decide on those first.`,
        );
      }
    }
  }

  /** Pending proposals the user could still act on, newest first. */
  async listPending(userId: string, threadId?: string): Promise<ProposalRecord[]> {
    return this.proposals.listLive(userId, new Date(), threadId);
  }

  async findOne(userId: string, id: string): Promise<ProposalRecord | null> {
    return this.proposals.findOne(id, userId);
  }

  /**
   * Executes a proposal the user approved.
   *
   * The PENDING -> EXECUTING transition is a conditional update, so two
   * concurrent confirms cannot both run the write: exactly one claims the row
   * and the other is told it is gone. Expiry is part of the same predicate, so
   * there is no window between checking the clock and acting on it.
   */
  async confirm(userId: string, id: string, locale: string): Promise<ProposalRecord> {
    const claimed = await this.proposals.claim(id, userId, new Date());
    if (!claimed) return this.claimFailure(userId, id);

    const row = await this.proposals.findOne(id, userId);
    if (!row) return this.claimFailure(userId, id);

    const action = getAction(row.kind);
    if (!action) return this.fail(id, userId, `Unknown action "${row.kind}"`);

    const payload = row.payload as Record<string, unknown>;

    try {
      // The stored payload is re-checked against live data rather than trusted.
      // It has sat in a column for up to 30 minutes: the category it points at
      // may have been deleted or renamed since the user read the card, in which
      // case they would be approving an effect that no longer matches the text.
      const rendered = await action.render(userId, payload, this.deps, locale);
      const approved = (row.preview as { fingerprint?: string } | null)?.fingerprint;
      if (approved && approved !== rendered.fingerprint) {
        // Handled below like any other ProposalError: the row is marked failed with this message.
        throw new ProposalError(
          "The data behind this action changed since it was proposed. Ask the assistant again.",
        );
      }

      const result = await action.execute(userId, payload, this.deps, {
        threadId: row.threadId ?? null,
        locale,
      });
      return await this.proposals.markConfirmed(id, userId, {
        resultId: result.resultId,
        affectedCount: result.affectedCount,
      });
    } catch (error) {
      const message =
        error instanceof ProposalError ? error.message : "The action could not be completed.";
      if (!(error instanceof ProposalError)) {
        this.logger.error(
          `Proposed action ${id} (${row.kind}) failed: ${(error as Error).message}`,
        );
      }
      return this.fail(id, userId, message);
    }
  }

  /** Declines a proposal. Guarded the same way as confirm, so a decline cannot overwrite a write that already happened. */
  async reject(userId: string, id: string): Promise<ProposalRecord> {
    const rejected = await this.proposals.reject(id, userId, new Date());
    if (!rejected) return this.claimFailure(userId, id);
    const row = await this.proposals.findOne(id, userId);
    if (!row) return this.claimFailure(userId, id);
    return row;
  }

  /** Declines everything still pending in a thread — used when the thread is deleted. */
  async rejectPendingForThread(userId: string, threadId: string): Promise<number> {
    return this.proposals.rejectPendingForThread(userId, threadId, new Date());
  }

  /**
   * Retires proposals nobody acted on, and rows left mid-flight by a crash.
   * Without this, `status = PENDING` queries resurface long-dead proposals as
   * confirmable cards that then fail on click.
   */
  async sweepStale(now = new Date()): Promise<{ expired: number; abandoned: number }> {
    const expired = await this.proposals.expirePending(now);
    const abandoned = await this.proposals.failExecuting(
      new Date(now.getTime() - 5 * 60 * 1000),
      "Interrupted while running — check whether it took effect before retrying.",
    );
    return { expired, abandoned };
  }

  private async fail(id: string, userId: string, message: string): Promise<ProposalRecord> {
    const row = await this.proposals.markFailed(id, userId, message);
    if (!row) throw new ProposalError("That action is no longer available.");
    return row;
  }

  /**
   * Uniform outcome for "not yours", "already decided" and "expired". Telling
   * them apart would confirm that another user's action id exists, and would
   * also leak whether a given action had already been run.
   */
  private claimFailure(userId: string, id: string): never {
    this.logger.warn(`Rejected claim on proposed action ${id} for user ${userId}`);
    throw new NotFoundException("That action is no longer available.");
  }

  /** Hourly sweep so stale proposals never reappear as confirmable cards. */
  @Cron("7 * * * *")
  async handleSweepCron(): Promise<void> {
    try {
      const { expired, abandoned } = await this.sweepStale();
      if (expired || abandoned) {
        this.logger.log(`Swept proposed actions: ${expired} expired, ${abandoned} abandoned`);
      }
    } catch (error) {
      this.logger.warn(`Proposed-action sweep failed: ${(error as Error).message}`);
    }
  }
}

/** Shapes a stored row into the client contract. */
export function toProposedActionDto(row: ProposalRecord): ProposedAction {
  const preview = (row.preview ?? {}) as {
    fields?: { key: string; value: string }[];
    destructive?: boolean;
    writeCount?: number;
  };
  return {
    id: row.id,
    kind: row.kind,
    summary: row.summary,
    fields: preview.fields ?? [],
    status: row.status as ProposedAction["status"],
    destructive: preview.destructive ?? false,
    writeCount: preview.writeCount ?? 1,
    affectedCount: row.affectedCount,
    error: row.error,
    expiresAt: row.expiresAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
  };
}
