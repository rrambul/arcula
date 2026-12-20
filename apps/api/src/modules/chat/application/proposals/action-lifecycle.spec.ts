import { getAction } from "./action-registry";
import { ProposalError } from "./proposal-types";
import type { IProposalLookupDao } from "../daos/proposal-lookup.dao.interface";

/**
 * Full resolve -> render -> execute walk for every action, including the
 * branches that only fire when the world changed underneath a proposal.
 */
describe("action lifecycle", () => {
  const TX_ID = "11111111-1111-4111-8111-111111111111";
  const existingTx = {
    id: TX_ID,
    title: "Coffee",
    amount: 12.5,
    date: new Date("2026-07-31T00:00:00.000Z"),
    type: "EXPENSE" as const,
    status: "PLANNED" as const,
    categoryId: "cat-1",
    installmentPurchaseId: null,
    recurringGroupId: null,
    categoryName: "Food",
  };

  let lookups: jest.Mocked<IProposalLookupDao>;
  let deps: any;

  beforeEach(() => {
    lookups = {
      findCategoriesByName: jest
        .fn()
        .mockResolvedValue([{ id: "cat-1", name: "Food", type: "EXPENSE" }]),
      listCategoryNames: jest.fn().mockResolvedValue(["Food"]),
      findCategory: jest.fn().mockResolvedValue({ id: "cat-1", name: "Food", type: "EXPENSE" }),
      categoryExists: jest.fn().mockResolvedValue(false),
      findTransaction: jest.fn().mockResolvedValue(existingTx),
    };
    deps = {
      lookups,
      createTransaction: { execute: jest.fn().mockResolvedValue({ id: "tx-new" }) },
      updateTransaction: { execute: jest.fn().mockResolvedValue({ id: TX_ID }) },
      deleteTransaction: { execute: jest.fn().mockResolvedValue(undefined) },
      createCategory: { execute: jest.fn().mockResolvedValue({ id: "cat-new" }) },
      createFund: { execute: jest.fn().mockResolvedValue({ id: "fund-new" }) },
      createWishlistItem: { execute: jest.fn().mockResolvedValue({ id: "wish-new" }) },
      memories: {
        findAllByUserId: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue({ id: "mem-new" }),
        pruneToLimit: jest.fn().mockResolvedValue(undefined),
      },
    };
  });

  const context = { threadId: "thread-1", locale: "en" };

  async function walk(kind: string, args: Record<string, unknown>) {
    const action = getAction(kind)!;
    const { payload, writeCount } = await action.resolve("user-1", args, deps);
    const rendered = await action.render("user-1", payload, deps, "en");
    const result = await action.execute("user-1", payload, deps, context);
    return { action, payload, writeCount, rendered, result };
  }

  describe("remember_fact", () => {
    const args = { kind: "GOAL", content: "Saving for a trip to Japan" };

    it("stores the fact against the thread it came from and prunes to the cap", async () => {
      const { result, rendered, payload } = await walk("remember_fact", args);
      expect(deps.memories.create).toHaveBeenCalledWith({
        userId: "user-1",
        kind: "GOAL",
        content: "Saving for a trip to Japan",
        sourceThreadId: "thread-1",
      });
      expect(deps.memories.pruneToLimit).toHaveBeenCalledWith("user-1", 40);
      expect(result).toEqual({ resultId: "mem-new", affectedCount: 1 });
      expect(payload).toEqual({ kind: "GOAL", content: "Saving for a trip to Japan" });
      expect(rendered.summary).toBe("Remember: Saving for a trip to Japan");
      expect(rendered.fields).toEqual([
        { key: "type", value: "GOAL" },
        { key: "description", value: "Saving for a trip to Japan" },
      ]);
    });

    it("cleans the sentence and caps it at the memory length limit", async () => {
      const long = "x".repeat(400);
      const { payload } = await walk("remember_fact", {
        kind: "FACT",
        content: `Likes\ncoffee\u202E ${long}`,
      });
      const content = payload.content as string;
      expect(content).toHaveLength(300);
      expect(content.startsWith("Likes coffee ")).toBe(true);
      expect(content).not.toContain("\u202E");
    });

    it("refuses to propose a fact the user already holds, ignoring case and spacing", async () => {
      deps.memories.findAllByUserId.mockResolvedValue([
        { id: "mem-1", content: "saving for  a trip TO Japan" },
      ]);
      await expect(getAction("remember_fact")!.resolve("user-1", args, deps)).rejects.toThrow(
        /already/,
      );
    });

    it("rejects an unknown kind or blank content", async () => {
      const action = getAction("remember_fact")!;
      await expect(
        action.resolve("user-1", { kind: "WHATEVER", content: "x y z" }, deps),
      ).rejects.toThrow(ProposalError);
      await expect(action.resolve("user-1", { kind: "FACT", content: "  " }, deps)).rejects.toThrow(
        ProposalError,
      );
      expect(deps.memories.create).not.toHaveBeenCalled();
    });

    it("is a no-op when the same fact was stored by another route while it waited", async () => {
      const action = getAction("remember_fact")!;
      const { payload } = await action.resolve("user-1", args, deps);
      deps.memories.findAllByUserId.mockResolvedValue([
        { id: "mem-dup", content: "Saving for a trip to Japan.".replace(".", "") },
      ]);
      const result = await action.execute("user-1", payload, deps, context);
      expect(deps.memories.create).not.toHaveBeenCalled();
      expect(result).toEqual({ resultId: "mem-dup", affectedCount: 0 });
    });

    it("keeps the fingerprint independent of locale", async () => {
      const action = getAction("remember_fact")!;
      const { payload } = await action.resolve("user-1", args, deps);
      const a = await action.render("user-1", payload, deps, "en");
      const b = await action.render("user-1", payload, deps, "pt-BR");
      expect(a.fingerprint).toBe(b.fingerprint);
    });
  });

  describe("create_transaction", () => {
    const args = {
      title: "Coffee",
      amount: 12.5,
      date: "2026-07-31",
      type: "EXPENSE",
      categoryName: "Food",
    };

    it("runs through the domain use case with the resolved category", async () => {
      const { result, rendered, writeCount } = await walk("create_transaction", args);
      expect(deps.createTransaction.execute).toHaveBeenCalledWith(
        "user-1",
        expect.objectContaining({ categoryId: "cat-1", amount: 12.5 }),
      );
      expect(result).toEqual({ resultId: "tx-new", affectedCount: 1 });
      expect(writeCount).toBe(1);
      expect(rendered.summary).toContain("Coffee");
    });

    it("includes an optional note in the preview only when given", async () => {
      const withNote = await walk("create_transaction", { ...args, description: "beans" });
      expect(withNote.rendered.fields.map((f) => f.key)).toContain("description");
      const without = await walk("create_transaction", args);
      expect(without.rendered.fields.map((f) => f.key)).not.toContain("description");
    });

    it("defaults an unspecified status to PAID", async () => {
      const { payload } = await walk("create_transaction", args);
      expect(payload.status).toBe("PAID");
    });

    it("rejects an income category being used for an expense", async () => {
      lookups.findCategoriesByName.mockResolvedValueOnce([]);
      lookups.listCategoryNames.mockResolvedValueOnce(["Salary"]);
      await expect(
        getAction("create_transaction")!.resolve(
          "user-1",
          { ...args, categoryName: "Salary" },
          deps,
        ),
      ).rejects.toThrow(ProposalError);
    });

    it("refuses when two categories share the name rather than picking one", async () => {
      lookups.findCategoriesByName.mockResolvedValueOnce([
        { id: "a", name: "Food", type: "EXPENSE" },
        { id: "b", name: "food", type: "EXPENSE" },
      ]);
      await expect(getAction("create_transaction")!.resolve("user-1", args, deps)).rejects.toThrow(
        /more than one/i,
      );
    });
  });

  describe("update_transaction", () => {
    it("changes only the fields given and shows before to after", async () => {
      const { payload, rendered } = await walk("update_transaction", {
        transactionId: TX_ID,
        amount: 20,
        status: "PAID",
      });

      expect(payload.changes).toEqual({ amount: 20, status: "PAID" });
      const keys = rendered.fields.map((f) => f.key);
      expect(keys).toContain("newAmount");
      expect(keys).toContain("newStatus");
      expect(keys).not.toContain("newTitle");
      expect(rendered.fields.find((f) => f.key === "newStatus")!.value).toBe("PLANNED → PAID");
    });

    it("renders a title, date and category change as a transition too", async () => {
      const { rendered } = await walk("update_transaction", {
        transactionId: TX_ID,
        title: "Espresso",
        date: "2026-08-01",
        categoryName: "Food",
      });
      const byKey = Object.fromEntries(rendered.fields.map((f) => [f.key, f.value]));
      expect(byKey.newTitle).toBe("Coffee → Espresso");
      expect(byKey.newDate).toContain("→");
      expect(byKey.newCategory).toBe("Food → Food");
    });

    it("passes each changed field to the domain use case, id first", async () => {
      await walk("update_transaction", { transactionId: TX_ID, amount: 20 });
      expect(deps.updateTransaction.execute).toHaveBeenCalledWith(
        TX_ID,
        "user-1",
        expect.objectContaining({ amount: 20 }),
      );
    });

    it("refuses a no-op update", async () => {
      await expect(
        getAction("update_transaction")!.resolve("user-1", { transactionId: TX_ID }, deps),
      ).rejects.toThrow(ProposalError);
    });

    it("refuses a transaction that is not the user own", async () => {
      lookups.findTransaction.mockResolvedValue(null);
      await expect(
        getAction("update_transaction")!.resolve(
          "user-1",
          { transactionId: TX_ID, amount: 5 },
          deps,
        ),
      ).rejects.toThrow(/does not exist/i);
    });

    it("fails rendering when the transaction was deleted after proposing", async () => {
      const action = getAction("update_transaction")!;
      const { payload } = await action.resolve("user-1", { transactionId: TX_ID, amount: 5 }, deps);
      lookups.findTransaction.mockResolvedValue(null);
      await expect(action.render("user-1", payload, deps, "en")).rejects.toThrow(
        /no longer exists/i,
      );
    });

    it("fails rendering when the new category was deleted after proposing", async () => {
      const action = getAction("update_transaction")!;
      const { payload } = await action.resolve(
        "user-1",
        { transactionId: TX_ID, categoryName: "Food" },
        deps,
      );
      lookups.findCategory.mockResolvedValue(null);
      await expect(action.render("user-1", payload, deps, "en")).rejects.toThrow(
        /no longer exists/i,
      );
    });
  });

  describe("delete_transaction", () => {
    it("previews what will be removed and deletes exactly one row", async () => {
      const { rendered, result } = await walk("delete_transaction", { transactionId: TX_ID });
      expect(rendered.summary).toContain("Coffee");
      expect(rendered.fields.map((f) => f.key)).toEqual(["title", "amount", "category", "date"]);
      expect(deps.deleteTransaction.execute).toHaveBeenCalledWith(TX_ID, "user-1");
      expect(result).toEqual({ resultId: TX_ID, affectedCount: 1 });
    });

    it("is the only destructive action registered", () => {
      expect(getAction("delete_transaction")!.destructive).toBe(true);
      expect(getAction("create_transaction")!.destructive).toBe(false);
    });

    it("fails rendering when the row is already gone", async () => {
      const action = getAction("delete_transaction")!;
      const { payload } = await action.resolve("user-1", { transactionId: TX_ID }, deps);
      lookups.findTransaction.mockResolvedValue(null);
      await expect(action.render("user-1", payload, deps, "en")).rejects.toThrow(
        /no longer exists/i,
      );
    });
  });

  describe("create_category", () => {
    it("creates a category and previews its colour when given", async () => {
      const { rendered, result } = await walk("create_category", {
        name: "Travel",
        type: "EXPENSE",
        color: "#10b981",
      });
      expect(rendered.fields.map((f) => f.key)).toEqual(["name", "type", "color"]);
      expect(deps.createCategory.execute).toHaveBeenCalledWith(
        "user-1",
        expect.objectContaining({ name: "Travel", color: "#10b981" }),
      );
      expect(result.resultId).toBe("cat-new");
    });

    it("omits colour from the preview when none was chosen", async () => {
      const { rendered } = await walk("create_category", { name: "Travel", type: "EXPENSE" });
      expect(rendered.fields.map((f) => f.key)).not.toContain("color");
    });

    it("refuses a name that already exists for that type", async () => {
      lookups.categoryExists.mockResolvedValue(true);
      await expect(
        getAction("create_category")!.resolve("user-1", { name: "Food", type: "EXPENSE" }, deps),
      ).rejects.toThrow(/already exists/i);
    });

    it("rejects a malformed colour", async () => {
      await expect(
        getAction("create_category")!.resolve(
          "user-1",
          { name: "Travel", type: "EXPENSE", color: "green" },
          deps,
        ),
      ).rejects.toThrow(ProposalError);
    });
  });

  describe("create_wishlist_item", () => {
    it("creates an item with its defaults and never links a goal implicitly", async () => {
      const { rendered, result } = await walk("create_wishlist_item", {
        title: "Laptop",
        price: 5000,
        plannedDate: "2026-12-01",
      });
      expect(rendered.fields.map((f) => f.key)).toEqual([
        "title",
        "price",
        "plannedDate",
        "term",
        "tier",
      ]);
      expect(deps.createWishlistItem.execute).toHaveBeenCalledWith(
        "user-1",
        expect.objectContaining({ category: "SHORT_TERM", tier: "ESSENTIAL", fundId: null }),
      );
      expect(result.resultId).toBe("wish-new");
    });

    it("accepts an explicit term and priority", async () => {
      const { payload } = await walk("create_wishlist_item", {
        title: "Car",
        price: 90000,
        plannedDate: "2027-01-01",
        category: "LONG_TERM",
        tier: "LUXURY",
      });
      expect(payload.category).toBe("LONG_TERM");
      expect(payload.tier).toBe("LUXURY");
    });
  });

  describe("create_goal", () => {
    it("creates a goal with an opening deposit", async () => {
      const { rendered, result, writeCount } = await walk("create_goal", {
        name: "Japan",
        initialAmount: 100,
        date: "2026-07-31",
      });
      // The goal row and the deposit transaction it writes into the month.
      expect(writeCount).toBe(2);
      expect(rendered.fields.map((f) => f.key)).toEqual(["name", "initialAmount"]);
      expect(deps.createFund.execute).toHaveBeenCalledWith(
        "user-1",
        expect.objectContaining({ name: "Japan", amount: 100, targetAmount: null }),
        "en",
      );
      expect(result.resultId).toBe("fund-new");
    });

    it("previews the target and deadline when both are set", async () => {
      const { rendered } = await walk("create_goal", {
        name: "Japan",
        initialAmount: 100,
        targetAmount: 12000,
        date: "2026-07-31",
        deadline: "2026-12-01",
      });
      expect(rendered.fields.map((f) => f.key)).toEqual([
        "name",
        "initialAmount",
        "targetAmount",
        "deadline",
      ]);
    });

    it("refuses a deadline with no target to reach by it", async () => {
      await expect(
        getAction("create_goal")!.resolve(
          "user-1",
          { name: "Japan", initialAmount: 100, date: "2026-07-31", deadline: "2026-12-01" },
          deps,
        ),
      ).rejects.toThrow(/targetAmount/i);
    });

    it("allows a zero opening deposit", async () => {
      const { payload } = await walk("create_goal", {
        name: "Japan",
        initialAmount: 0,
        date: "2026-07-31",
      });
      expect(payload.amount).toBe(0);
    });
  });

  describe("input hardening, applied to every action", () => {
    it("rejects a date that is not a calendar date", async () => {
      await expect(
        getAction("create_transaction")!.resolve(
          "user-1",
          { title: "x", amount: 1, date: "31/07/2026", type: "EXPENSE", categoryName: "Food" },
          deps,
        ),
      ).rejects.toThrow(/YYYY-MM-DD/);
    });

    it("rejects a negative amount", async () => {
      await expect(
        getAction("create_transaction")!.resolve(
          "user-1",
          { title: "x", amount: -5, date: "2026-07-31", type: "EXPENSE", categoryName: "Food" },
          deps,
        ),
      ).rejects.toThrow(/positive/i);
    });

    it("rounds sub-cent precision to what the money column can hold", async () => {
      const { payload } = await walk("create_transaction", {
        title: "x",
        amount: 12.3456,
        date: "2026-07-31",
        type: "EXPENSE",
        categoryName: "Food",
      });
      expect(payload.amount).toBe(12.35);
    });

    it("rejects a transaction id that is not a uuid", async () => {
      await expect(
        getAction("delete_transaction")!.resolve("user-1", { transactionId: "tx-1" }, deps),
      ).rejects.toThrow(ProposalError);
    });

    it("strips bidi and zero-width characters that could disguise a value", async () => {
      const { payload } = await walk("create_transaction", {
        title: "Cof‮fee​",
        amount: 1,
        date: "2026-07-31",
        type: "EXPENSE",
        categoryName: "Food",
      });
      expect(payload.title).toBe("Coffee");
    });
  });
});
