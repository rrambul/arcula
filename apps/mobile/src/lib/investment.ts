import { InvestmentType } from "@arcula/shared-types";
import type { Investment } from "@arcula/shared-types";

export const INVESTMENT_TYPE_LABEL: Record<InvestmentType, string> = {
  [InvestmentType.TREASURY]: "Treasury",
  [InvestmentType.FIXED_INCOME]: "Fixed income",
  [InvestmentType.STOCKS]: "Stocks",
  [InvestmentType.FUNDS]: "Funds",
  [InvestmentType.OTHER]: "Other",
  [InvestmentType.FII]: "Real estate funds",
  [InvestmentType.ETF]: "ETF",
  [InvestmentType.CRYPTO]: "Crypto",
  [InvestmentType.POUPANCA]: "Savings",
  [InvestmentType.PREVIDENCIA]: "Pension",
  [InvestmentType.COE]: "COE",
};

/** Only the active (not planned) investments. */
export function activeInvestments(investments: Investment[]): Investment[] {
  return investments.filter((i) => !i.isPlanned);
}
