"use client";

import type { useTranslations } from "next-intl";
import { InvestmentType } from "@arcula/shared-types";
import {
  IconBuildingBank as Landmark,
  IconBuilding as Apartment,
  IconBuildings as Building2,
  IconCertificate as Certificate,
  IconChartBar as BarChart,
  IconChartLine as LineChart,
  IconChartPie as PieChart,
  IconCurrencyBitcoin as Bitcoin,
  IconPigMoney as PiggyBank,
  IconUmbrella as Umbrella,
  IconWallet as Wallet,
} from "@tabler/icons-react";

/** Every investment type, in the order the form's type select lists them. */
export const INVESTMENT_TYPES: InvestmentType[] = [
  InvestmentType.TREASURY,
  InvestmentType.FIXED_INCOME,
  InvestmentType.STOCKS,
  InvestmentType.FUNDS,
  InvestmentType.OTHER,
  InvestmentType.FII,
  InvestmentType.ETF,
  InvestmentType.CRYPTO,
  InvestmentType.POUPANCA,
  InvestmentType.PREVIDENCIA,
  InvestmentType.COE,
];

const TYPE_ICONS: Record<InvestmentType, React.ElementType> = {
  [InvestmentType.TREASURY]: Landmark,
  [InvestmentType.FIXED_INCOME]: Building2,
  [InvestmentType.STOCKS]: LineChart,
  [InvestmentType.FUNDS]: PieChart,
  [InvestmentType.OTHER]: Wallet,
  [InvestmentType.FII]: Apartment,
  [InvestmentType.ETF]: BarChart,
  [InvestmentType.CRYPTO]: Bitcoin,
  [InvestmentType.POUPANCA]: PiggyBank,
  [InvestmentType.PREVIDENCIA]: Umbrella,
  [InvestmentType.COE]: Certificate,
};

/** The bare icon for a type (the wallet when the type is not known yet), for places without the tinted tile. */
export function getTypeIcon(type: InvestmentType | undefined): React.ElementType {
  return (type && TYPE_ICONS[type]) || Wallet;
}

/**
 * Per-type colour classes. Every class is written out in full (no string
 * building) so Tailwind sees it in the source and generates it.
 * `bg` tints the icon tile, `icon` colours the glyph, `bar` fills the breakdown bar.
 */
export const TYPE_COLORS: Record<InvestmentType, { bg: string; icon: string; bar: string }> = {
  [InvestmentType.TREASURY]: {
    bg: "bg-blue-100 dark:bg-blue-950",
    icon: "text-blue-600 dark:text-blue-400",
    bar: "bg-blue-600 dark:bg-blue-400",
  },
  [InvestmentType.FIXED_INCOME]: {
    bg: "bg-green-100 dark:bg-green-950",
    icon: "text-green-600 dark:text-green-400",
    bar: "bg-green-600 dark:bg-green-400",
  },
  [InvestmentType.STOCKS]: {
    bg: "bg-purple-100 dark:bg-purple-950",
    icon: "text-purple-600 dark:text-purple-400",
    bar: "bg-purple-600 dark:bg-purple-400",
  },
  [InvestmentType.FUNDS]: {
    bg: "bg-orange-100 dark:bg-orange-950",
    icon: "text-orange-600 dark:text-orange-400",
    bar: "bg-orange-600 dark:bg-orange-400",
  },
  [InvestmentType.OTHER]: {
    bg: "bg-gray-100 dark:bg-gray-800",
    icon: "text-gray-600 dark:text-gray-400",
    bar: "bg-gray-600 dark:bg-gray-400",
  },
  [InvestmentType.FII]: {
    bg: "bg-teal-100 dark:bg-teal-950",
    icon: "text-teal-600 dark:text-teal-400",
    bar: "bg-teal-600 dark:bg-teal-400",
  },
  [InvestmentType.ETF]: {
    bg: "bg-cyan-100 dark:bg-cyan-950",
    icon: "text-cyan-600 dark:text-cyan-400",
    bar: "bg-cyan-600 dark:bg-cyan-400",
  },
  [InvestmentType.CRYPTO]: {
    bg: "bg-amber-100 dark:bg-amber-950",
    icon: "text-amber-600 dark:text-amber-400",
    bar: "bg-amber-600 dark:bg-amber-400",
  },
  [InvestmentType.POUPANCA]: {
    bg: "bg-pink-100 dark:bg-pink-950",
    icon: "text-pink-600 dark:text-pink-400",
    bar: "bg-pink-600 dark:bg-pink-400",
  },
  [InvestmentType.PREVIDENCIA]: {
    bg: "bg-indigo-100 dark:bg-indigo-950",
    icon: "text-indigo-600 dark:text-indigo-400",
    bar: "bg-indigo-600 dark:bg-indigo-400",
  },
  [InvestmentType.COE]: {
    bg: "bg-rose-100 dark:bg-rose-950",
    icon: "text-rose-600 dark:text-rose-400",
    bar: "bg-rose-600 dark:bg-rose-400",
  },
};

const TYPE_LABEL_KEYS: Record<InvestmentType, string> = {
  [InvestmentType.TREASURY]: "typeTreasury",
  [InvestmentType.FIXED_INCOME]: "typeFixedIncome",
  [InvestmentType.STOCKS]: "typeStocks",
  [InvestmentType.FUNDS]: "typeFunds",
  [InvestmentType.OTHER]: "typeOther",
  [InvestmentType.FII]: "typeFii",
  [InvestmentType.ETF]: "typeEtf",
  [InvestmentType.CRYPTO]: "typeCrypto",
  [InvestmentType.POUPANCA]: "typePoupanca",
  [InvestmentType.PREVIDENCIA]: "typePrevidencia",
  [InvestmentType.COE]: "typeCoe",
};

export function getTypeLabel(
  type: InvestmentType,
  t: ReturnType<typeof useTranslations<"investments">>,
) {
  return t(TYPE_LABEL_KEYS[type]);
}

const ICON_SIZES = {
  sm: { box: "h-8 w-8", icon: "h-4 w-4" },
  md: { box: "h-10 w-10", icon: "h-5 w-5" },
};

/** The type's icon on its tinted tile — used by the breakdown rows and the position cards. */
export function InvestmentTypeIcon({
  type,
  size,
}: {
  type: InvestmentType;
  size: keyof typeof ICON_SIZES;
}) {
  const Icon = TYPE_ICONS[type];
  const colors = TYPE_COLORS[type];
  const { box, icon } = ICON_SIZES[size];
  return (
    <div className={`flex ${box} shrink-0 items-center justify-center rounded-lg ${colors.bg}`}>
      <Icon className={`${icon} ${colors.icon}`} />
    </div>
  );
}
