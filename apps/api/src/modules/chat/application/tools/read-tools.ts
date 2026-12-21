import { MONTH_REGEX } from "@arcula/shared-validators";
import { getMonthRange, parseMonthString } from "@arcula/shared-utils";
import type { AiToolDefinition } from "../../../../infrastructure/ai/ai-provider.interface";
import type { GetMonthlySummaryUseCase } from "../../../summary/application/queries/get-monthly-summary.use-case";
import type {
  ChatTransactionFilters,
  ChatWishlistFilters,
  IChatReadDao,
} from "../daos/chat-read.dao.interface";

const MAX_TX = 50;

/** The tools the model may call on its own. Every one of them only reads. */
export const READ_TOOLS: AiToolDefinition[] = [
  {
    name: "get_monthly_summary",
    description:
      "Get the financial summary for a single month: total income, expenses, balance, investments, spending per category, and budget groups.",
    inputSchema: {
      type: "object",
      properties: { month: { type: "string", description: "Month as YYYY-MM" } },
      required: ["month"],
    },
  },
  {
    name: "query_transactions",
    description:
      "Query the user's transactions over a month range with optional filters. Returns the total amount, count, and a capped list. Use this for questions about specific spending, merchants, or biggest expenses.",
    inputSchema: {
      type: "object",
      properties: {
        startMonth: { type: "string", description: "Start month YYYY-MM (inclusive)" },
        endMonth: {
          type: "string",
          description: "End month YYYY-MM (inclusive). Defaults to startMonth.",
        },
        type: { type: "string", enum: ["EXPENSE", "RECEIVABLE"] },
        categoryName: { type: "string", description: "Filter by category name (partial match)" },
        search: { type: "string", description: "Filter by text in the transaction title" },
        sort: {
          type: "string",
          enum: ["amount_desc", "date_desc"],
          description: "Default date_desc",
        },
        limit: { type: "number", description: "Max rows to return (1-50, default 20)" },
      },
      required: ["startMonth"],
    },
  },
  {
    name: "list_categories",
    description: "List the user's expense and receivable categories (id, name, type).",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "query_wishlist",
    description:
      "List the user's purchase wishlist: things they plan to buy, with title, price, planned date, term (short/long), payment method (null when not decided), number of installments (1 = paid in one go), and whether it's already purchased. Use this for questions about planned purchases, how much the wishlist costs, or what they want to buy.",
    inputSchema: {
      type: "object",
      properties: {
        includePurchased: {
          type: "boolean",
          description:
            "Include items already marked as purchased. Defaults to false (only pending items).",
        },
        category: {
          type: "string",
          enum: ["SHORT_TERM", "LONG_TERM"],
          description: "Filter by term.",
        },
      },
    },
  },
];

/**
 * Runs the read tools for one user. Each result is the JSON string handed back
 * to the model; bad input comes back as an "Error: ..." string, not a throw, so
 * the model can correct itself.
 */
export class ChatReadTools {
  constructor(
    private readonly reads: IChatReadDao,
    private readonly monthlySummary: GetMonthlySummaryUseCase,
  ) {}

  async run(userId: string, name: string, input: Record<string, unknown>): Promise<string> {
    switch (name) {
      case "get_monthly_summary":
        return this.monthlySummaryTool(userId, textInput(input.month) ?? "");
      case "query_transactions":
        return this.queryTransactions(userId, input);
      case "list_categories":
        return this.listCategories(userId);
      case "query_wishlist":
        return this.wishlist(userId, input);
      default:
        return `Error: unknown tool "${name}"`;
    }
  }

  private async monthlySummaryTool(userId: string, month: string): Promise<string> {
    if (!MONTH_REGEX.test(month)) return 'Error: "month" must be YYYY-MM';
    const s = await this.monthlySummary.execute(userId, month);
    return JSON.stringify({
      month: s.month,
      totalIncome: s.totalIncome,
      totalExpenses: s.totalExpenses,
      balance: s.balance,
      totalInvestments: s.totalInvestments,
      expensesByCategory: s.expensesByCategory.map((c) => ({
        name: c.categoryName,
        total: c.total,
      })),
      budgetGroups: s.budgetGroupSummary.map((b) => ({
        name: b.name,
        target: b.monthlyTarget,
        spent: b.actual,
      })),
    });
  }

  private async queryTransactions(userId: string, input: Record<string, unknown>): Promise<string> {
    const startMonth = textInput(input.startMonth) ?? "";
    const endMonth = textInput(input.endMonth) ?? startMonth;
    if (!MONTH_REGEX.test(startMonth) || !MONTH_REGEX.test(endMonth)) {
      return 'Error: "startMonth"/"endMonth" must be YYYY-MM';
    }
    const startParts = parseMonthString(startMonth);
    const endParts = parseMonthString(endMonth);
    const start = getMonthRange(startParts.year, startParts.month).start;
    const end = getMonthRange(endParts.year, endParts.month).end;

    const filters: ChatTransactionFilters = {
      range: { start, end },
      sort: input.sort === "amount_desc" ? "amount_desc" : "date_desc",
      take: Math.max(1, Math.min(Number(input.limit) || 20, MAX_TX)),
    };
    if (input.type === "EXPENSE" || input.type === "RECEIVABLE") filters.type = input.type;
    if (typeof input.categoryName === "string" && input.categoryName.trim()) {
      filters.categoryName = input.categoryName.trim();
    }
    if (typeof input.search === "string" && input.search.trim()) {
      filters.search = input.search.trim();
    }

    const { count, totalAmount, rows } = await this.reads.queryTransactions(userId, filters);
    const categoryNote = count === 0 ? await this.unknownCategoryNote(userId, filters) : null;

    return JSON.stringify({
      ...(categoryNote ? { note: categoryNote } : {}),
      count,
      totalAmount,
      returned: rows.length,
      transactions: rows.map((r) => ({
        id: r.id,
        date: r.date.toISOString().slice(0, 10),
        title: r.title,
        amount: r.amount,
        category: r.categoryName,
        type: r.type,
        status: r.status,
      })),
    });
  }

  /**
   * When a category filter matches none of the user's categories, says so and
   * lists the real names. Without it, a model that guessed a name (often in
   * another language: "Alimentação" for "Food") reads "0 transactions" as
   * "nothing spent" and tells the user so.
   */
  private async unknownCategoryNote(
    userId: string,
    filters: ChatTransactionFilters,
  ): Promise<string | null> {
    const wanted = filters.categoryName?.toLowerCase();
    if (!wanted) return null;
    const names = (await this.reads.listCategories(userId)).map((c) => c.name);
    if (names.some((name) => name.toLowerCase().includes(wanted))) return null;
    return `No category matches "${filters.categoryName}". This is not an answer for the user yet. The user's categories are: ${names.join(", ")}. Pick the one that means the same thing (the user may have asked in another language) and call query_transactions again with that categoryName.`;
  }

  private async listCategories(userId: string): Promise<string> {
    const categories = await this.reads.listCategories(userId);
    return JSON.stringify(categories);
  }

  private async wishlist(userId: string, input: Record<string, unknown>): Promise<string> {
    const filters: ChatWishlistFilters = { includePurchased: input.includePurchased === true };
    if (input.category === "SHORT_TERM" || input.category === "LONG_TERM")
      filters.category = input.category;

    const items = await this.reads.listWishlistItems(userId, filters);

    return JSON.stringify({
      count: items.length,
      totalPrice: items.reduce((sum, i) => sum + i.price, 0),
      items: items.map((i) => ({
        title: i.title,
        description: i.description,
        price: i.price,
        plannedDate: i.plannedDate.toISOString().slice(0, 10),
        term: i.category,
        paymentMethod: i.paymentMethod,
        installments: i.installments,
        purchased: i.purchased,
      })),
    });
  }
}

/**
 * A tool argument as text, or `undefined` when it is absent. The schema asks
 * for a string; anything else keeps a text form, which the format checks reject.
 */
function textInput(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}
