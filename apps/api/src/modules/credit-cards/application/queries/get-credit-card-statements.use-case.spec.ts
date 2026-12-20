import { GetCreditCardStatementsUseCase } from "./get-credit-card-statements.use-case";
import { CreditCardEntity } from "../../domain/entities/credit-card.entity";
import type { ICreditCardRepository } from "../../domain/repositories/credit-card.repository.interface";
import type { ICreditCardStatementDao } from "../daos/credit-card-statement.dao.interface";

function card(id: string, closingDay: number, dueDay: number) {
  return new CreditCardEntity({
    id,
    userId: "user-1",
    name: id,
    brand: null,
    creditLimit: 5000,
    closingDay,
    dueDay,
    color: null,
    icon: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
}

describe("GetCreditCardStatementsUseCase", () => {
  let cards: jest.Mocked<ICreditCardRepository>;
  let dao: jest.Mocked<ICreditCardStatementDao>;
  let useCase: GetCreditCardStatementsUseCase;

  beforeEach(() => {
    cards = {
      findAllByUserId: jest.fn().mockResolvedValue([]),
      findByIdAndUserId: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    dao = {
      sumStatementExpenses: jest.fn().mockResolvedValue([]),
      sumUnpaidExpenses: jest.fn().mockResolvedValue([]),
      sumUnpaidPlannedPurchaseExpenses: jest.fn().mockResolvedValue([]),
    };
    useCase = new GetCreditCardStatementsUseCase(cards, dao);
  });

  it("answers an empty list, reading nothing else, when the user has no card", async () => {
    await expect(useCase.execute("user-1", "2026-06")).resolves.toEqual([]);
    expect(cards.findAllByUserId).toHaveBeenCalledWith("user-1");
    expect(dao.sumStatementExpenses).not.toHaveBeenCalled();
    expect(dao.sumUnpaidExpenses).not.toHaveBeenCalled();
  });

  it("reads each card's expenses in its own cycle, through the end of the closing day", async () => {
    cards.findAllByUserId.mockResolvedValue([card("nu", 5, 15), card("inter", 25, 5)]);

    await useCase.execute("user-1", "2026-06");

    expect(dao.sumStatementExpenses).toHaveBeenCalledWith("user-1", [
      {
        creditCardId: "nu",
        start: new Date("2026-05-06T00:00:00.000Z"),
        end: new Date("2026-06-05T23:59:59.999Z"),
      },
      {
        creditCardId: "inter",
        start: new Date("2026-05-26T00:00:00.000Z"),
        end: new Date("2026-06-25T23:59:59.999Z"),
      },
    ]);
    expect(dao.sumUnpaidExpenses).toHaveBeenCalledWith("user-1");
    expect(dao.sumUnpaidPlannedPurchaseExpenses).toHaveBeenCalledWith("user-1");
  });

  it("gives each card its cycle, due date, statement total, paid part and used limit", async () => {
    cards.findAllByUserId.mockResolvedValue([card("nu", 5, 15), card("inter", 25, 5)]);
    dao.sumStatementExpenses.mockResolvedValue([
      { creditCardId: "nu", status: "PAID", total: 300.1 },
      { creditCardId: "nu", status: "PLANNED", total: 100.2 },
      { creditCardId: "nu", status: "OVERDUE", total: 50 },
    ]);
    dao.sumUnpaidExpenses.mockResolvedValue([
      { creditCardId: "nu", total: 1550.2 },
      { creditCardId: "inter", total: 800 },
    ]);
    dao.sumUnpaidPlannedPurchaseExpenses.mockResolvedValue([{ creditCardId: "inter", total: 300 }]);

    await expect(useCase.execute("user-1", "2026-06")).resolves.toEqual([
      {
        creditCardId: "nu",
        cycleStart: "2026-05-06",
        cycleEnd: "2026-06-05",
        dueDate: "2026-06-15",
        statementTotal: 450.3,
        statementPaid: 300.1,
        usedLimit: 1550.2,
        plannedPurchases: 0,
      },
      {
        // Nothing in the cycle; a planned purchase's parcelas stay out of the used limit.
        creditCardId: "inter",
        cycleStart: "2026-05-26",
        cycleEnd: "2026-06-25",
        dueDate: "2026-07-05",
        statementTotal: 0,
        statementPaid: 0,
        usedLimit: 500,
        plannedPurchases: 300,
      },
    ]);
  });

  it("rounds the sums to cents", async () => {
    cards.findAllByUserId.mockResolvedValue([card("nu", 5, 15)]);
    dao.sumStatementExpenses.mockResolvedValue([
      { creditCardId: "nu", status: "PAID", total: 0.1 },
      { creditCardId: "nu", status: "PAID", total: 0.2 },
    ]);
    dao.sumUnpaidExpenses.mockResolvedValue([{ creditCardId: "nu", total: 0.3 }]);
    dao.sumUnpaidPlannedPurchaseExpenses.mockResolvedValue([{ creditCardId: "nu", total: 0.1 }]);

    const [nu] = await useCase.execute("user-1", "2026-06");

    expect(nu).toMatchObject({
      statementTotal: 0.3,
      statementPaid: 0.3,
      usedLimit: 0.2,
      plannedPurchases: 0.1,
    });
  });
});
