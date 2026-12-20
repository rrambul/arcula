import { Injectable } from "@nestjs/common";
import type { ProposedAction as PrismaProposedAction } from "@arcula/database";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type {
  IProposedActionRepository,
  NewProposedAction,
  ProposedActionRecord,
} from "../../domain/repositories/proposed-action.repository.interface";

const toRecord = (row: PrismaProposedAction): ProposedActionRecord => ({
  id: row.id,
  threadId: row.threadId,
  kind: row.kind,
  payload: row.payload,
  preview: row.preview,
  summary: row.summary,
  status: row.status,
  affectedCount: row.affectedCount,
  error: row.error,
  expiresAt: row.expiresAt,
  createdAt: row.createdAt,
});

@Injectable()
export class PrismaProposedActionRepository implements IProposedActionRepository {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  create(data: NewProposedAction): Promise<{ id: string; summary: string }> {
    return this.uow.client.proposedAction.create({
      data: {
        ...data,
        payload: data.payload as never,
        preview: data.preview as never,
      },
      select: { id: true, summary: true },
    });
  }

  countLive(userId: string, now: Date, threadId?: string): Promise<number> {
    return this.uow.client.proposedAction.count({
      where: {
        userId,
        ...(threadId ? { threadId } : {}),
        status: "PENDING",
        expiresAt: { gt: now },
      },
    });
  }

  async listLive(userId: string, now: Date, threadId?: string): Promise<ProposedActionRecord[]> {
    const rows = await this.uow.client.proposedAction.findMany({
      where: {
        userId,
        status: "PENDING",
        expiresAt: { gt: now },
        ...(threadId ? { threadId } : {}),
      },
      orderBy: { createdAt: "asc" },
    });
    return rows.map(toRecord);
  }

  async findOne(id: string, userId: string): Promise<ProposedActionRecord | null> {
    const row = await this.uow.client.proposedAction.findFirst({ where: { id, userId } });
    return row ? toRecord(row) : null;
  }

  async claim(id: string, userId: string, now: Date): Promise<boolean> {
    // Expiry is part of the same predicate, so there is no window between
    // checking the clock and acting on it.
    const { count } = await this.uow.client.proposedAction.updateMany({
      where: { id, userId, status: "PENDING", expiresAt: { gt: now } },
      data: { status: "EXECUTING", decidedAt: now },
    });
    return count === 1;
  }

  async markConfirmed(
    id: string,
    userId: string,
    result: { resultId: string | null; affectedCount: number | null },
  ): Promise<ProposedActionRecord> {
    const row = await this.uow.client.proposedAction.update({
      where: { id, userId },
      data: { status: "CONFIRMED", resultId: result.resultId, affectedCount: result.affectedCount },
    });
    return toRecord(row);
  }

  async markFailed(
    id: string,
    userId: string,
    error: string,
  ): Promise<ProposedActionRecord | null> {
    // Scoped by userId as well as id: no path should ever be able to flip a row
    // belonging to someone else, even via a bug upstream.
    await this.uow.client.proposedAction.updateMany({
      where: { id, userId },
      data: { status: "FAILED", error },
    });
    return this.findOne(id, userId);
  }

  async reject(id: string, userId: string, now: Date): Promise<boolean> {
    const { count } = await this.uow.client.proposedAction.updateMany({
      where: { id, userId, status: "PENDING" },
      data: { status: "REJECTED", decidedAt: now },
    });
    return count === 1;
  }

  async rejectPendingForThread(userId: string, threadId: string, now: Date): Promise<number> {
    const { count } = await this.uow.client.proposedAction.updateMany({
      where: { userId, threadId, status: "PENDING" },
      data: { status: "REJECTED", decidedAt: now },
    });
    return count;
  }

  async expirePending(now: Date): Promise<number> {
    const { count } = await this.uow.client.proposedAction.updateMany({
      where: { status: "PENDING", expiresAt: { lte: now } },
      data: { status: "EXPIRED" },
    });
    return count;
  }

  async failExecuting(claimedBefore: Date, error: string): Promise<number> {
    const { count } = await this.uow.client.proposedAction.updateMany({
      where: { status: "EXECUTING", decidedAt: { lte: claimedBefore } },
      data: { status: "FAILED", error },
    });
    return count;
  }
}
