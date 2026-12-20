import { Inject, Injectable } from "@nestjs/common";
import {
  FUND_REPOSITORY,
  type IFundRepository,
} from "../../domain/repositories/fund.repository.interface";

@Injectable()
export class ListFundsUseCase {
  constructor(
    @Inject(FUND_REPOSITORY)
    private readonly repo: IFundRepository,
  ) {}

  async execute(userId: string) {
    const items = await this.repo.findAllByUserId(userId);
    if (items.length === 0) return [];

    const spentByFund = await this.repo.sumSpentByFund(
      userId,
      items.map((f) => f.id),
    );

    return items.map((fund) => {
      const spent = spentByFund.get(fund.id) ?? 0;
      const plain = fund.toPlain();
      const totalAmount = plain.totalAmount ?? plain.amount;

      return {
        ...plain,
        spent: Math.round(spent * 100) / 100,
        available: Math.round((totalAmount - spent) * 100) / 100,
      };
    });
  }
}
