import { Inject, Injectable } from "@nestjs/common";
import {
  INVESTMENT_REPOSITORY,
  type IInvestmentRepository,
} from "../../domain/repositories/investment.repository.interface";

@Injectable()
export class ListInvestmentsUseCase {
  constructor(
    @Inject(INVESTMENT_REPOSITORY)
    private readonly repo: IInvestmentRepository,
  ) {}

  async execute(userId: string) {
    const items = await this.repo.findAllByUserId(userId);
    return items.map((i) => i.toPlain());
  }
}
