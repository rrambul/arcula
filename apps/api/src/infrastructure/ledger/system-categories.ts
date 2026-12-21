import type { Prisma } from "@arcula/database";
import { SYSTEM_CATEGORY_NAMES, type SystemCategoryKind } from "@arcula/shared-utils";
import { normalizeLocale } from "../i18n/locale";

interface SystemCategoryDef {
  type: "EXPENSE" | "RECEIVABLE";
  names: { "pt-BR": string; en: string };
  icon: string;
  color: string;
}

/**
 * The categories the linked transactions are filed under, created for the user
 * the first time they are needed. They stay assignable to a budget, and their
 * icon and color stay editable, but their name and type are fixed (the
 * categories module keeps them): they are found again by any of their
 * localized names, so a renamed one would be lost and a new one created next
 * to it. The names live in shared-utils so the apps can mark them.
 */
const SYSTEM_CATEGORIES: Record<SystemCategoryKind, SystemCategoryDef> = {
  INVESTMENTS: { ...SYSTEM_CATEGORY_NAMES.INVESTMENTS, icon: "📈", color: "#8b5cf6" },
  INVESTMENT_WITHDRAWALS: {
    ...SYSTEM_CATEGORY_NAMES.INVESTMENT_WITHDRAWALS,
    icon: "🏦",
    color: "#8b5cf6",
  },
  FUND_DEPOSITS: { ...SYSTEM_CATEGORY_NAMES.FUND_DEPOSITS, icon: "🐷", color: "#f59e0b" },
};

/**
 * The id of the user's system category of this kind, found by any of its
 * localized names, or created in `locale` the first time it is needed.
 */
export async function ensureSystemCategory(
  db: Prisma.TransactionClient,
  userId: string,
  kind: SystemCategoryKind,
  locale: string | undefined,
): Promise<string> {
  const def = SYSTEM_CATEGORIES[kind];
  const names = Object.values(def.names);
  const existing = await db.category.findFirst({
    where: {
      userId,
      type: def.type,
      OR: names.map((name) => ({ name: { equals: name, mode: "insensitive" as const } })),
    },
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });
  if (existing) return existing.id;

  const created = await db.category.create({
    data: {
      userId,
      type: def.type,
      name: def.names[normalizeLocale(locale)],
      icon: def.icon,
      color: def.color,
    },
    select: { id: true },
  });
  return created.id;
}
