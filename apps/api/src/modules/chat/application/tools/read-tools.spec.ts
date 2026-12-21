import { ChatReadTools, READ_TOOLS } from "./read-tools";
import type { IChatReadDao } from "../daos/chat-read.dao.interface";

describe("ChatReadTools", () => {
  let reads: jest.Mocked<IChatReadDao>;
  let summary: { execute: jest.Mock };
  let tools: ChatReadTools;
  const userId = "user-1";

  beforeEach(() => {
    reads = {
      queryTransactions: jest.fn(),
      listCategories: jest.fn(),
      listWishlistItems: jest.fn(),
    };
    summary = { execute: jest.fn() };
    tools = new ChatReadTools(reads, summary as any);
  });

  it("defines exactly the four read tools, none of them a propose_* write", () => {
    expect(READ_TOOLS.map((t) => t.name)).toEqual([
      "get_monthly_summary",
      "query_transactions",
      "list_categories",
      "query_wishlist",
    ]);
    for (const tool of READ_TOOLS) expect(tool.name).not.toMatch(/^propose_/);
  });

  it("returns an error string for an unknown tool", async () => {
    expect(await tools.run(userId, "propose_create_transaction", {})).toBe(
      'Error: unknown tool "propose_create_transaction"',
    );
  });

  it("get_monthly_summary validates the month before querying", async () => {
    expect(await tools.run(userId, "get_monthly_summary", {})).toContain("Error");
    expect(summary.execute).not.toHaveBeenCalled();
  });

  it("query_transactions spans the month range, sorts by amount and caps the limit", async () => {
    reads.queryTransactions.mockResolvedValue({ count: 0, totalAmount: 0, rows: [] });

    const out = JSON.parse(
      await tools.run(userId, "query_transactions", {
        startMonth: "2026-01",
        endMonth: "2026-03",
        sort: "amount_desc",
        limit: 500,
        type: "BOGUS",
      }),
    );

    expect(out).toEqual({ count: 0, totalAmount: 0, returned: 0, transactions: [] });
    const [scopedTo, filters] = reads.queryTransactions.mock.calls[0]!;
    expect(scopedTo).toBe(userId);
    expect(filters.take).toBe(50);
    expect(filters.sort).toBe("amount_desc");
    expect(filters).not.toHaveProperty("type");
    expect(filters.range.start.getTime()).toBeLessThan(filters.range.end.getTime());
  });

  it("query_transactions defaults endMonth to startMonth and sorts by date", async () => {
    reads.queryTransactions.mockResolvedValue({ count: 1, totalAmount: 10, rows: [] });
    await tools.run(userId, "query_transactions", { startMonth: "2026-02" });
    const [, filters] = reads.queryTransactions.mock.calls[0]!;
    expect(filters.take).toBe(20);
    expect(filters.sort).toBe("date_desc");
  });

  it("query_transactions lists the real categories when the category filter matches none", async () => {
    reads.queryTransactions.mockResolvedValue({ count: 0, totalAmount: 0, rows: [] });
    reads.listCategories.mockResolvedValue([
      { id: "c1", name: "Food", type: "EXPENSE" as any },
      { id: "c2", name: "Housing", type: "EXPENSE" as any },
    ]);
    const out = JSON.parse(
      await tools.run(userId, "query_transactions", {
        startMonth: "2026-11",
        categoryName: "Alimentação",
      }),
    );
    expect(out.note).toContain('No category matches "Alimentação"');
    expect(out.note).toContain("Food, Housing");
    expect(out.count).toBe(0);
  });

  it("query_transactions adds no note when the category exists but has no rows", async () => {
    reads.queryTransactions.mockResolvedValue({ count: 0, totalAmount: 0, rows: [] });
    reads.listCategories.mockResolvedValue([{ id: "c1", name: "Food", type: "EXPENSE" as any }]);
    const out = JSON.parse(
      await tools.run(userId, "query_transactions", { startMonth: "2026-11", categoryName: "foo" }),
    );
    expect(out.note).toBeUndefined();
  });

  it("query_transactions skips the category lookup when rows matched", async () => {
    reads.queryTransactions.mockResolvedValue({ count: 1, totalAmount: 10, rows: [] });
    await tools.run(userId, "query_transactions", { startMonth: "2026-11", categoryName: "Food" });
    expect(reads.listCategories).not.toHaveBeenCalled();
  });
});
