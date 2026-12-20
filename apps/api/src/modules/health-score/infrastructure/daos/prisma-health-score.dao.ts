import { Injectable } from "@nestjs/common";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import { sumGoalDepositsInRange } from "../../../../infrastructure/ledger/linked-rows";
import type { IHealthScoreDao } from "../../application/daos/health-score.dao.interface";

@Injectable()
export class PrismaHealthScoreDao implements IHealthScoreDao {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  sumGoalDeposits(userId: string, { start, end }: { start: Date; end: Date }): Promise<number> {
    return sumGoalDepositsInRange(this.uow.client, userId, start, end);
  }
}
