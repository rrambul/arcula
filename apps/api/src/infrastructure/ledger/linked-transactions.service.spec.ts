import { MovementType } from "@arcula/shared-types";
import { LinkedTransactionsService, movementCashDirection } from "./linked-transactions.service";

describe("LinkedTransactionsService", () => {
  let service: LinkedTransactionsService;
  let db: any;
  const date = new Date("2026-06-10");

  beforeEach(() => {
    db = {
      category: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: "cat-new" }),
      },
      transaction: {
        create: jest.fn().mockResolvedValue({ id: "tx-1" }),
        update: jest.fn().mockResolvedValue({ id: "tx-1" }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        delete: jest.fn().mockResolvedValue({ id: "tx-1" }),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    service = new LinkedTransactionsService();
  });

  describe("movementCashDirection", () => {
    it("moves cash out on an aporte, back in on a resgate, and not at all otherwise", () => {
      expect(movementCashDirection(MovementType.APORTE)).toBe("EXPENSE");
      expect(movementCashDirection(MovementType.RESGATE)).toBe("RECEIVABLE");
      expect(movementCashDirection(MovementType.PROVENTO)).toBeNull();
      expect(movementCashDirection(MovementType.MARCACAO)).toBeNull();
    });
  });

  describe("the system category", () => {
    it("reuses an existing category found by any of its localized names, oldest first", async () => {
      db.category.findFirst.mockResolvedValue({ id: "cat-existing" });

      await service.recordInvestment(db, {
        userId: "u1",
        investmentId: "inv-1",
        name: "Selic",
        amount: 100,
        date,
        isPlanned: false,
      });

      expect(db.category.findFirst).toHaveBeenCalledWith({
        where: {
          userId: "u1",
          type: "EXPENSE",
          OR: [
            { name: { equals: "Investimentos", mode: "insensitive" } },
            { name: { equals: "Investments", mode: "insensitive" } },
          ],
        },
        select: { id: true },
        orderBy: { createdAt: "asc" },
      });
      expect(db.category.create).not.toHaveBeenCalled();
      expect(db.transaction.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ categoryId: "cat-existing" }) }),
      );
    });

    it("creates the category in the caller locale the first time, pt-BR by default", async () => {
      await service.recordInvestment(db, {
        userId: "u1",
        investmentId: "inv-1",
        name: "Selic",
        amount: 100,
        date,
        isPlanned: false,
      });
      expect(db.category.create).toHaveBeenCalledWith({
        data: {
          userId: "u1",
          type: "EXPENSE",
          name: "Investimentos",
          icon: "📈",
          color: "#8b5cf6",
        },
        select: { id: true },
      });

      await service.recordFundDeposit(db, {
        userId: "u1",
        fundRowId: "f1",
        name: "Trip",
        amount: 100,
        date,
        isPlanned: false,
        locale: "en",
      });
      expect(db.category.create).toHaveBeenLastCalledWith({
        data: { userId: "u1", type: "EXPENSE", name: "Goals", icon: "🐷", color: "#f59e0b" },
        select: { id: true },
      });
    });
  });

  describe("investments", () => {
    it("records the opening amount as a PAID expense linked to the investment", async () => {
      await service.recordInvestment(db, {
        userId: "u1",
        investmentId: "inv-1",
        name: "Selic",
        amount: 5000,
        date,
        isPlanned: false,
      });
      expect(db.transaction.create).toHaveBeenCalledWith({
        data: {
          userId: "u1",
          categoryId: "cat-new",
          investmentId: "inv-1",
          title: "Selic",
          amount: 5000,
          date,
          type: "EXPENSE",
          status: "PAID",
        },
      });
    });

    it("records a planned investment as a PLANNED expense", async () => {
      await service.recordInvestment(db, {
        userId: "u1",
        investmentId: "inv-1",
        name: "Selic",
        amount: 5000,
        date,
        isPlanned: true,
      });
      expect(db.transaction.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: "PLANNED" }) }),
      );
    });

    it("syncInvestment follows the row and flips the status when the investment becomes real", async () => {
      await service.syncInvestment(db, {
        userId: "u1",
        investmentId: "inv-1",
        name: "Renamed",
        amount: 6000,
        date,
        isPlanned: false,
      });
      expect(db.transaction.updateMany).toHaveBeenCalledWith({
        where: { investmentId: "inv-1", userId: "u1" },
        data: { title: "Renamed", amount: 6000, date, status: "PAID" },
      });
    });

    it("retitleInvestment renames every aporte transaction of the investment", async () => {
      await service.retitleInvestment(db, "u1", "inv-1", "Renamed");
      expect(db.transaction.updateMany).toHaveBeenCalledWith({
        where: { userId: "u1", investmentMovement: { investmentId: "inv-1" } },
        data: { title: "Renamed" },
      });
    });
  });

  describe("movements", () => {
    const base = {
      userId: "u1",
      movementId: "mov-1",
      investmentName: "Selic",
      amount: 300,
      date,
      isPlanned: false,
    };

    it("records an aporte as a PAID expense", async () => {
      await service.recordMovement(db, { ...base, type: MovementType.APORTE });
      expect(db.transaction.create).toHaveBeenCalledWith({
        data: {
          userId: "u1",
          categoryId: "cat-new",
          investmentMovementId: "mov-1",
          title: "Selic",
          amount: 300,
          date,
          type: "EXPENSE",
          status: "PAID",
        },
      });
    });

    it("records a resgate as RECEIVED income under the withdrawals category", async () => {
      await service.recordMovement(db, { ...base, type: MovementType.RESGATE });
      expect(db.category.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ type: "RECEIVABLE" }) }),
      );
      expect(db.transaction.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ type: "RECEIVABLE", status: "RECEIVED" }),
        }),
      );
    });

    it("records nothing for a provento or a marcação", async () => {
      await service.recordMovement(db, { ...base, type: MovementType.PROVENTO });
      await service.recordMovement(db, { ...base, type: MovementType.MARCACAO });
      expect(db.transaction.create).not.toHaveBeenCalled();
      expect(db.category.findFirst).not.toHaveBeenCalled();
    });

    it("syncMovement updates the linked transaction in place when the direction is unchanged", async () => {
      db.transaction.findFirst.mockResolvedValue({ id: "tx-1", type: "EXPENSE" });
      await service.syncMovement(
        db,
        { ...base, type: MovementType.APORTE, amount: 450, isPlanned: true },
        { typeChanged: false },
      );
      expect(db.category.findFirst).not.toHaveBeenCalled();
      expect(db.transaction.update).toHaveBeenCalledWith({
        where: { id: "tx-1" },
        data: { title: "Selic", amount: 450, date, type: "EXPENSE", status: "PLANNED" },
      });
    });

    it("syncMovement re-files the transaction when an aporte is edited into a resgate", async () => {
      db.transaction.findFirst.mockResolvedValue({ id: "tx-1", type: "EXPENSE" });
      await service.syncMovement(
        db,
        { ...base, type: MovementType.RESGATE },
        { typeChanged: true },
      );
      expect(db.transaction.update).toHaveBeenCalledWith({
        where: { id: "tx-1" },
        data: {
          categoryId: "cat-new",
          title: "Selic",
          amount: 300,
          date,
          type: "RECEIVABLE",
          status: "RECEIVED",
        },
      });
    });

    it("syncMovement deletes the transaction when the movement stops moving cash", async () => {
      db.transaction.findFirst.mockResolvedValue({ id: "tx-1", type: "EXPENSE" });
      await service.syncMovement(
        db,
        { ...base, type: MovementType.MARCACAO },
        { typeChanged: true },
      );
      expect(db.transaction.delete).toHaveBeenCalledWith({ where: { id: "tx-1" } });
      expect(db.transaction.update).not.toHaveBeenCalled();
    });

    it("syncMovement creates the transaction when an edit turned a non-cash movement into a cash one", async () => {
      await service.syncMovement(db, { ...base, type: MovementType.APORTE }, { typeChanged: true });
      expect(db.transaction.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ investmentMovementId: "mov-1" }),
        }),
      );
    });

    it("syncMovement leaves a cash movement older than the link alone, so an edit never rewrites an old month", async () => {
      await service.syncMovement(
        db,
        { ...base, type: MovementType.APORTE, amount: 999 },
        { typeChanged: false },
      );
      expect(db.transaction.create).not.toHaveBeenCalled();
      expect(db.transaction.update).not.toHaveBeenCalled();
    });

    it("syncMovement is a no-op for a non-cash movement that never had a transaction", async () => {
      await service.syncMovement(
        db,
        { ...base, type: MovementType.PROVENTO },
        { typeChanged: false },
      );
      expect(db.transaction.delete).not.toHaveBeenCalled();
      expect(db.transaction.create).not.toHaveBeenCalled();
    });
  });

  describe("goal deposits", () => {
    it("records a deposit as a PAID expense linked to the fund row that holds it", async () => {
      await service.recordFundDeposit(db, {
        userId: "u1",
        fundRowId: "child-1",
        name: "Trip",
        amount: 250,
        date,
        isPlanned: false,
      });
      expect(db.transaction.create).toHaveBeenCalledWith({
        data: {
          userId: "u1",
          categoryId: "cat-new",
          fundContributionId: "child-1",
          title: "Trip",
          amount: 250,
          date,
          type: "EXPENSE",
          status: "PAID",
        },
      });
    });

    it("syncFundDeposit follows the row it is linked to", async () => {
      await service.syncFundDeposit(db, {
        userId: "u1",
        fundRowId: "child-1",
        name: "Trip",
        amount: 300,
        date,
        isPlanned: true,
      });
      expect(db.transaction.updateMany).toHaveBeenCalledWith({
        where: { fundContributionId: "child-1", userId: "u1" },
        data: { title: "Trip", amount: 300, date, status: "PLANNED" },
      });
    });

    it("recordFundDeposit writes nothing for a goal that opens at zero", async () => {
      await service.recordFundDeposit(db, {
        userId: "u1",
        fundRowId: "fund-1",
        name: "Trip",
        amount: 0,
        date,
        isPlanned: false,
      });
      expect(db.transaction.create).not.toHaveBeenCalled();
      expect(db.category.findFirst).not.toHaveBeenCalled();
      expect(db.category.create).not.toHaveBeenCalled();
    });

    it("syncFundDeposit deletes the deposit when the amount goes down to zero", async () => {
      await service.syncFundDeposit(db, {
        userId: "u1",
        fundRowId: "fund-1",
        name: "Trip",
        amount: 0,
        date,
        isPlanned: false,
      });
      expect(db.transaction.deleteMany).toHaveBeenCalledWith({
        where: { fundContributionId: "fund-1", userId: "u1" },
      });
      expect(db.transaction.updateMany).not.toHaveBeenCalled();
      expect(db.transaction.create).not.toHaveBeenCalled();
    });

    it("syncFundDeposit creates no deposit when there is no linked row (a goal raised from zero)", async () => {
      db.transaction.updateMany.mockResolvedValue({ count: 0 });
      await service.syncFundDeposit(db, {
        userId: "u1",
        fundRowId: "fund-1",
        name: "Trip",
        amount: 500,
        date,
        isPlanned: false,
      });
      expect(db.transaction.updateMany).toHaveBeenCalledTimes(1);
      expect(db.transaction.create).not.toHaveBeenCalled();
    });

    it("retitleFundDeposits renames the deposits of every contribution of the goal", async () => {
      await service.retitleFundDeposits(db, "u1", "fund-1", "Japan");
      expect(db.transaction.updateMany).toHaveBeenCalledWith({
        where: { userId: "u1", fundContribution: { parentId: "fund-1" } },
        data: { title: "Japan" },
      });
    });
  });
});
