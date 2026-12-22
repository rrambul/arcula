import { Injectable } from "@nestjs/common";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import {
  LINKED_TRANSACTION_WHERE,
  UNLINKED_TRANSACTION_WHERE,
} from "../../../../infrastructure/ledger/linked-rows";
import type {
  ITrendSummaryDao,
  TrendInvestmentRow,
  TrendLinkedRow,
  TrendTransactionRow,
} from "../../application/daos/trend-summary.dao.interface";

@Injectable()
export class PrismaTrendSummaryDao implements ITrendSummaryDao {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async listUnlinkedTransactions(
    userId: string,
    { start, end }: { start: Date; end: Date },
  ): Promise<TrendTransactionRow[]> {
    const rows = await this.uow.client.transaction.findMany({
      where: { userId, date: { gte: start, lte: end }, ...UNLINKED_TRANSACTION_WHERE },
      select: { date: true, type: true, amount: true, status: true },
    });
    return rows.map((t) => ({
      date: t.date,
      amount: Number(t.amount),
      type: t.type,
      status: t.status,
    }));
  }

  async listLinkedTransactions(
    userId: string,
    { start, end }: { start: Date; end: Date },
  ): Promise<TrendLinkedRow[]> {
    const rows = await this.uow.client.transaction.findMany({
      where: { userId, date: { gte: start, lte: end }, ...LINKED_TRANSACTION_WHERE },
      select: { date: true, type: true, amount: true },
    });
    return rows.map((t) => ({ date: t.date, amount: Number(t.amount), type: t.type }));
  }

  async listInvestmentsStarted(
    userId: string,
    { start, end }: { start: Date; end: Date },
  ): Promise<TrendInvestmentRow[]> {
    const rows = await this.uow.client.investment.findMany({
      where: { userId, date: { gte: start, lte: end } },
      select: { date: true, amount: true, isPlanned: true },
    });
    return rows.map((inv) => ({
      date: inv.date,
      amount: Number(inv.amount),
      isPlanned: inv.isPlanned,
    }));
  }

  async listAportes(
    userId: string,
    { start, end }: { start: Date; end: Date },
  ): Promise<TrendInvestmentRow[]> {
    const rows = await this.uow.client.investmentMovement.findMany({
      where: { userId, type: "APORTE", date: { gte: start, lte: end } },
      select: { date: true, amount: true, isPlanned: true },
    });
    return rows.map((mv) => ({
      date: mv.date,
      amount: Number(mv.amount),
      isPlanned: mv.isPlanned,
    }));
  }
}
