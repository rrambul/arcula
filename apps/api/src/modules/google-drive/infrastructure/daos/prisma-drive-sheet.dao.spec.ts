import { PrismaDriveSheetDao } from "./prisma-drive-sheet.dao";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";

describe("PrismaDriveSheetDao", () => {
  let dao: PrismaDriveSheetDao;
  let db: { $queryRaw: jest.Mock; transaction: { findMany: jest.Mock } };

  const transaction = (overrides: Record<string, unknown> = {}) => ({
    date: new Date("2026-10-05T00:00:00.000Z"),
    title: "Groceries",
    description: null,
    category: { name: "Food" },
    creditCard: null,
    fund: null,
    type: "EXPENSE",
    status: "PAID",
    amount: { toString: () => "12.50", valueOf: () => 12.5 },
    tags: ["home"],
    investmentId: null,
    investmentMovementId: null,
    fundContributionId: null,
    ...overrides,
  });

  beforeEach(() => {
    db = { $queryRaw: jest.fn(), transaction: { findMany: jest.fn() } };
    dao = new PrismaDriveSheetDao(new PrismaUnitOfWork(db as any));
  });

  it("maps the fingerprint query rows", async () => {
    const latest = new Date("2026-10-01T00:00:00.000Z");
    db.$queryRaw.mockResolvedValue([
      { month: "2026-10", count: 2, total: "30.00", latest_update: latest, names: "abc" },
    ]);

    await expect(dao.getMonthFingerprints("user-1")).resolves.toEqual([
      { month: "2026-10", count: 2, total: "30.00", latestUpdate: latest, names: "abc" },
    ]);
    const [strings, ...values] = db.$queryRaw.mock.calls[0];
    expect(strings.join("?")).toContain("GROUP BY 1");
    expect(values).toEqual(["user-1"]);
  });

  it("reads the month’s rows in its UTC range with names joined", async () => {
    db.transaction.findMany.mockResolvedValue([
      transaction(),
      transaction({
        creditCard: { name: "Nubank" },
        fund: { name: "Trip" },
        investmentMovementId: "mv1",
      }),
      transaction({ fundContributionId: "fc1" }),
      transaction({ investmentId: "inv1" }),
    ]);

    const rows = await dao.getMonthRows("user-1", "2026-10");

    const { where, orderBy } = db.transaction.findMany.mock.calls[0][0];
    expect(where).toEqual({
      userId: "user-1",
      date: {
        gte: new Date("2026-10-01T00:00:00.000Z"),
        lte: new Date("2026-10-31T23:59:59.999Z"),
      },
    });
    expect(orderBy).toEqual([{ date: "asc" }, { createdAt: "asc" }]);
    expect(rows[0]).toEqual({
      date: new Date("2026-10-05T00:00:00.000Z"),
      title: "Groceries",
      description: null,
      categoryName: "Food",
      type: "EXPENSE",
      status: "PAID",
      amount: 12.5,
      creditCardName: null,
      fundName: null,
      tags: ["home"],
      linkedTo: null,
    });
    expect(rows[1]).toMatchObject({
      creditCardName: "Nubank",
      fundName: "Trip",
      linkedTo: "investment",
    });
    expect(rows[2]?.linkedTo).toBe("goal");
    expect(rows[3]?.linkedTo).toBe("investment");
  });
});
