import { PrismaHealthScoreDao } from "./prisma-health-score.dao";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";

describe("PrismaHealthScoreDao", () => {
  let dao: PrismaHealthScoreDao;
  let db: { fund: { aggregate: jest.Mock } };

  const userId = "user-1";
  const june = {
    start: new Date("2026-06-01T00:00:00.000Z"),
    end: new Date("2026-06-30T23:59:59.999Z"),
  };

  beforeEach(() => {
    db = { fund: { aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }) } };
    dao = new PrismaHealthScoreDao(new PrismaUnitOfWork(db as any));
  });

  describe("sumGoalDeposits", () => {
    it("sums the month's goal rows of this user, planned ones left out", async () => {
      db.fund.aggregate.mockResolvedValue({ _sum: { amount: 2000 } });

      await expect(dao.sumGoalDeposits(userId, june)).resolves.toBe(2000);

      const [arg] = db.fund.aggregate.mock.calls[0]!;
      expect(arg.where).toMatchObject({
        userId,
        isPlanned: false,
        date: { gte: june.start, lte: june.end },
      });
      expect(arg._sum).toEqual({ amount: true });
    });

    it("turns an empty sum into 0", async () => {
      await expect(dao.sumGoalDeposits(userId, june)).resolves.toBe(0);
    });
  });
});
