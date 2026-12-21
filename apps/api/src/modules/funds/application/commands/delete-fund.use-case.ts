import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  FUND_REPOSITORY,
  type IFundRepository,
} from "../../domain/repositories/fund.repository.interface";

@Injectable()
export class DeleteFundUseCase {
  constructor(
    @Inject(FUND_REPOSITORY)
    private readonly repo: IFundRepository,
  ) {}

  async execute(id: string, userId: string): Promise<void> {
    const existing = await this.repo.findByIdAndUserId(id, userId);
    if (!existing) throw new NotFoundException("Fund not found");

    if (!(await this.repo.delete(id, userId))) throw new NotFoundException("Fund not found");
  }
}
