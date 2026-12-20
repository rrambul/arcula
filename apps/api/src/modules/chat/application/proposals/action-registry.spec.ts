import { PROPOSED_ACTION_FIELD_KEYS } from "@arcula/shared-types";
import { allActions, formatDisplayDate, getAction } from "./action-registry";
import type { IProposalLookupDao } from "../daos/proposal-lookup.dao.interface";

describe("action registry", () => {
  const lookups: jest.Mocked<IProposalLookupDao> = {
    findCategoriesByName: jest
      .fn()
      .mockResolvedValue([{ id: "cat-1", name: "Food", type: "EXPENSE" }]),
    listCategoryNames: jest.fn().mockResolvedValue(["Food"]),
    // Rendering a payload's category finds it; the name-clash check when
    // creating one finds nothing.
    findCategory: jest.fn().mockResolvedValue({ id: "cat-1", name: "Food", type: "EXPENSE" }),
    categoryExists: jest.fn().mockResolvedValue(false),
    findTransaction: jest.fn().mockResolvedValue({
      id: "tx-1",
      title: "Coffee",
      amount: 12.5,
      date: new Date("2026-07-31T00:00:00.000Z"),
      type: "EXPENSE",
      status: "PAID",
      categoryId: "cat-1",
      installmentPurchaseId: null,
      recurringGroupId: null,
      categoryName: "Food",
    }),
  };
  const memories: any = {
    findAllByUserId: jest.fn().mockResolvedValue([]),
    create: jest.fn(),
    pruneToLimit: jest.fn(),
  };
  const deps: any = { lookups, memories };

  const sampleArgs: Record<string, Record<string, unknown>> = {
    create_transaction: {
      title: "Coffee",
      amount: 12.5,
      date: "2026-07-31",
      type: "EXPENSE",
      categoryName: "Food",
    },
    update_transaction: { transactionId: "11111111-1111-4111-8111-111111111111", amount: 20 },
    delete_transaction: { transactionId: "11111111-1111-4111-8111-111111111111" },
    create_category: { name: "Travel", type: "EXPENSE" },
    create_wishlist_item: { title: "Laptop", price: 5000, plannedDate: "2026-12-01" },
    create_goal: { name: "Japan", initialAmount: 100, date: "2026-07-31" },
    remember_fact: { kind: "GOAL", content: "Saving for a trip to Japan" },
  };

  it("exposes a sample for every registered action, so this file cannot silently miss one", () => {
    expect(Object.keys(sampleArgs).sort()).toEqual(
      allActions()
        .map((a) => a.kind)
        .sort(),
    );
  });

  it("never accepts model-authored display text as an argument", () => {
    for (const action of allActions()) {
      const props = Object.keys((action.inputSchema as any).properties ?? {});
      for (const forbidden of ["summary", "preview", "fields", "destructive", "status_text"]) {
        expect(props).not.toContain(forbidden);
      }
    }
  });

  it("only emits preview field keys the clients can translate", async () => {
    for (const action of allActions()) {
      const { payload } = await action.resolve("user-1", sampleArgs[action.kind]!, deps);
      const rendered = await action.render("user-1", payload, deps, "en");
      for (const field of rendered.fields) {
        expect(PROPOSED_ACTION_FIELD_KEYS).toContain(field.key as never);
      }
    }
  });

  it("produces a stable fingerprint for the same payload and a different one when data moves", async () => {
    const action = getAction("create_transaction")!;
    const { payload } = await action.resolve("user-1", sampleArgs.create_transaction!, deps);

    const a = await action.render("user-1", payload, deps, "en");
    const b = await action.render("user-1", payload, deps, "pt-BR");
    // Locale must not change the fingerprint, or confirming in another language
    // would look like the data moved.
    expect(a.fingerprint).toBe(b.fingerprint);

    lookups.findCategory.mockResolvedValueOnce({ id: "cat-1", name: "Renamed", type: "EXPENSE" });
    const c = await action.render("user-1", payload, deps, "en");
    expect(c.fingerprint).not.toBe(a.fingerprint);
  });

  it("refuses to delete an installment payment, whose blast radius exceeds the card", async () => {
    lookups.findTransaction.mockResolvedValueOnce({
      id: "tx-1",
      title: "iPhone 3/12",
      amount: 500,
      date: new Date(),
      type: "EXPENSE",
      status: "PAID",
      categoryId: "cat-1",
      installmentPurchaseId: "ip-1",
      recurringGroupId: null,
      categoryName: "Tech",
    });
    await expect(
      getAction("delete_transaction")!.resolve("user-1", sampleArgs.delete_transaction!, deps),
    ).rejects.toThrow(/installment/i);
  });

  it("refuses to delete a member of a recurring series", async () => {
    lookups.findTransaction.mockResolvedValueOnce({
      id: "tx-1",
      title: "Rent",
      amount: 2500,
      date: new Date(),
      type: "EXPENSE",
      status: "PAID",
      categoryId: "cat-1",
      installmentPurchaseId: null,
      recurringGroupId: "rg-1",
      categoryName: "Home",
    });
    await expect(
      getAction("delete_transaction")!.resolve("user-1", sampleArgs.delete_transaction!, deps),
    ).rejects.toThrow(/recurring/i);
  });

  it("parses a calendar date at UTC midnight so it cannot shift a day", async () => {
    const action = getAction("create_transaction")!;
    const { payload } = await action.resolve("user-1", sampleArgs.create_transaction!, deps);
    expect(payload.date).toBe("2026-07-31T00:00:00.000Z");
  });

  it("tells the model a fact is only saved once the user approves it", () => {
    expect(getAction("remember_fact")!.description).toMatch(/after the user approves/i);
  });

  describe("formatDisplayDate", () => {
    const date = "2026-07-31T00:00:00.000Z";

    it("renders in the requested locale", () => {
      expect(formatDisplayDate(date, "en-US")).toBe("07/31/2026");
      expect(formatDisplayDate(date, "pt-BR")).toBe("31/07/2026");
    });

    it("falls back to pt-BR instead of throwing on a locale Intl rejects", () => {
      // A bad locale reaching render() at confirm time would otherwise flip
      // the proposal to FAILED.
      expect(() => new Intl.DateTimeFormat("not a locale")).toThrow();
      expect(formatDisplayDate(date, "not a locale")).toBe("31/07/2026");
    });

    it("keeps rendering a proposal whose locale is garbage", async () => {
      const action = getAction("create_transaction")!;
      const { payload } = await action.resolve("user-1", sampleArgs.create_transaction!, deps);
      await expect(action.render("user-1", payload, deps, "x-!!")).resolves.toMatchObject({
        fields: expect.arrayContaining([{ key: "date", value: "31/07/2026" }]),
      });
    });
  });

  it("scopes every lookup to the calling user", async () => {
    lookups.findCategoriesByName.mockClear();
    await getAction("create_transaction")!.resolve("user-9", sampleArgs.create_transaction!, deps);
    expect(lookups.findCategoriesByName).toHaveBeenCalledWith("user-9", "Food", "EXPENSE");
  });
});
