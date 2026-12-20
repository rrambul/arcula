import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  BUDGET_GROUP_REPOSITORY,
  type IBudgetGroupRepository,
} from "../../domain/repositories/budget-group.repository.interface";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";
import type { AssignInvestmentsInput } from "@arcula/shared-validators";

@Injectable()
export class AssignInvestmentsUseCase {
  constructor(
    @Inject(BUDGET_GROUP_REPOSITORY)
    private readonly repo: IBudgetGroupRepository,
    private readonly ownedRefs: OwnedRefsService,
  ) {}

  async execute(id: string, userId: string, data: AssignInvestmentsInput) {
    const existing = await this.repo.findByIdAndUserId(id, userId);
    if (!existing) throw new NotFoundException("Budget group not found");

    // A foreign id used to surface as a Prisma P2025 (a 500); now it is a 404
    // before anything is written.
    await this.ownedRefs.assertInvestments(userId, data.investmentIds);

    await this.repo.assignInvestments(id, userId, data.investmentIds);
    const updated = await this.repo.findByIdAndUserId(id, userId);
    if (!updated) throw new NotFoundException("Budget group not found");
    return updated.toPlain();
  }
}
