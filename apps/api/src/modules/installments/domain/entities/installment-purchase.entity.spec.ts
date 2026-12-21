import { DomainRuleViolation } from "../../../../shared/domain/domain-rule-violation";
import { InstallmentPurchaseEntity, InstallmentPurchaseProps } from "./installment-purchase.entity";

describe("InstallmentPurchaseEntity", () => {
  const baseProps: InstallmentPurchaseProps = {
    id: "inst-1",
    userId: "user-1",
    creditCardId: "cc-1",
    fundId: null,
    title: "New Laptop",
    description: "MacBook Pro M4",
    totalAmount: 12000,
    numInstallments: 12,
    firstInstallmentDate: new Date("2026-04-01"),
    isPlanned: false,
    createdAt: new Date("2026-04-01"),
    updatedAt: new Date("2026-04-01"),
  };

  it("exposes all props via getters", () => {
    const entity = new InstallmentPurchaseEntity(baseProps);

    expect(entity.id).toBe("inst-1");
    expect(entity.userId).toBe("user-1");
    expect(entity.creditCardId).toBe("cc-1");
    expect(entity.fundId).toBeNull();
    expect(entity.title).toBe("New Laptop");
    expect(entity.description).toBe("MacBook Pro M4");
    expect(entity.totalAmount).toBe(12000);
    expect(entity.numInstallments).toBe(12);
    expect(entity.firstInstallmentDate).toEqual(new Date("2026-04-01"));
  });

  it("computes installmentAmount correctly (even division)", () => {
    const entity = new InstallmentPurchaseEntity(baseProps);

    expect(entity.installmentAmount).toBe(1000);
  });

  it("computes installmentAmount correctly (uneven division)", () => {
    const entity = new InstallmentPurchaseEntity({
      ...baseProps,
      totalAmount: 100,
      numInstallments: 3,
    });

    expect(entity.installmentAmount).toBe(33.33);
  });

  it("handles null creditCardId and fundId", () => {
    const entity = new InstallmentPurchaseEntity({ ...baseProps, creditCardId: null });

    expect(entity.creditCardId).toBeNull();
  });

  it("returns a plain object via toPlain()", () => {
    const entity = new InstallmentPurchaseEntity(baseProps);
    const plain = entity.toPlain();

    expect(plain).toEqual(baseProps);
  });

  it("toPlain() returns a new object", () => {
    const entity = new InstallmentPurchaseEntity(baseProps);
    const plain = entity.toPlain();

    expect(plain).not.toBe(baseProps);
  });

  const planned = () => new InstallmentPurchaseEntity({ ...baseProps, isPlanned: true });
  const real = () => new InstallmentPurchaseEntity(baseProps);
  const paid = (amount: number) => ({ status: "PAID", amount });
  const unpaid = (amount: number) => ({ status: "PLANNED", amount });

  describe("confirm", () => {
    it("marks a planned purchase real, keeping its start date", () => {
      expect(planned().confirm()).toEqual({ isPlanned: false });
      expect(planned().confirm(new Date("2026-04-01"))).toEqual({ isPlanned: false });
    });

    it("re-anchors the start date when it moves", () => {
      const date = new Date("2026-06-01");
      expect(planned().confirm(date)).toEqual({ isPlanned: false, firstInstallmentDate: date });
    });

    it("refuses a purchase that is already confirmed", () => {
      expect(() => real().confirm()).toThrow(
        new DomainRuleViolation("This purchase is already confirmed"),
      );
    });
  });

  describe("parcela status", () => {
    it("never lets a parcela of a planned purchase be PAID", () => {
      expect(planned().allowsParcelaStatus("PAID")).toBe(false);
      expect(planned().allowsParcelaStatus("PLANNED")).toBe(true);
      expect(real().allowsParcelaStatus("PAID")).toBe(true);
    });

    it("assertParcelaStatus refuses PAID on a planned purchase and passes the rest", () => {
      expect(() => planned().assertParcelaStatus("PAID")).toThrow(
        "This purchase hasn't been confirmed yet, so its installments can't be marked paid",
      );
      expect(() => planned().assertParcelaStatus("PLANNED")).not.toThrow();
      expect(() => planned().assertParcelaStatus(undefined)).not.toThrow();
      expect(() => real().assertParcelaStatus("PAID")).not.toThrow();
    });
  });

  describe("setPlanned", () => {
    it("changes nothing when the purchase is already in that state", () => {
      expect(real().setPlanned(false, 3)).toEqual({});
      expect(planned().setPlanned(true, 0)).toEqual({});
    });

    it("confirms a planned purchase, and plans one with nothing paid", () => {
      expect(planned().setPlanned(false, 0)).toEqual({ isPlanned: false });
      expect(real().setPlanned(true, 0)).toEqual({ isPlanned: true });
    });

    it("refuses to plan a purchase with paid parcelas", () => {
      expect(() => real().setPlanned(true, 1)).toThrow(
        new DomainRuleViolation(
          "This purchase has paid installments, so it can't go back to being planned",
        ),
      );
    });
  });

  describe("reprice", () => {
    it("returns what the unpaid parcelas share of the new total", () => {
      expect(real().reprice([paid(400), unpaid(400), unpaid(400)], 2000)).toBe(1600);
    });

    it("accepts a total equal to what was paid, even when the paid sum carries float noise", () => {
      expect(real().reprice([paid(0.1), paid(0.2), unpaid(1)], 0.3)).toBe(0);
    });

    it("refuses a total below what was paid", () => {
      expect(() => real().reprice([paid(1000), unpaid(1000)], 500)).toThrow(
        /less than the amount already paid/,
      );
    });

    it("refuses a plan with every parcela paid", () => {
      expect(() => real().reprice([paid(500), paid(500)], 1200)).toThrow(
        "Every installment is already paid, so the total can't be changed",
      );
    });

    it("checks the paid sum before the empty tail", () => {
      expect(() => real().reprice([paid(500)], 100)).toThrow(/less than the amount already paid/);
    });
  });

  describe("reschedule", () => {
    const parcelas = [paid(1000), unpaid(1000), unpaid(1000)];
    const purchase = () =>
      new InstallmentPurchaseEntity({ ...baseProps, totalAmount: 3000, numInstallments: 3 });

    it("keeps the current values for the fields the request leaves out", () => {
      expect(purchase().reschedule(parcelas, {})).toEqual({
        totalAmount: 3000,
        numInstallments: 3,
        firstInstallmentDate: baseProps.firstInstallmentDate,
        tailCount: 2,
        tailAmount: 2000,
      });
    });

    it("settles a longer, dearer plan around the paid parcela", () => {
      expect(purchase().reschedule(parcelas, { numInstallments: 5, totalAmount: 5000 })).toEqual(
        expect.objectContaining({ tailCount: 4, tailAmount: 4000 }),
      );
    });

    it("moves the start of a plan with nothing paid", () => {
      const date = new Date("2026-08-01");
      expect(
        purchase().reschedule([unpaid(1500), unpaid(1500)], { firstInstallmentDate: date })
          .firstInstallmentDate,
      ).toEqual(date);
    });

    it("lets a request resend the current start date of a plan with paid parcelas", () => {
      expect(() =>
        purchase().reschedule(parcelas, { firstInstallmentDate: new Date("2026-04-01") }),
      ).not.toThrow();
    });

    it("refuses to move the start of a plan with paid parcelas", () => {
      expect(() =>
        purchase().reschedule(parcelas, { firstInstallmentDate: new Date("2026-05-01") }),
      ).toThrow("This purchase has paid installments, so its start date can't be moved");
    });

    it("refuses to shorten the plan below its paid parcelas", () => {
      expect(() =>
        purchase().reschedule([paid(1000), paid(1000), unpaid(1000)], { numInstallments: 1 }),
      ).toThrow(
        "This purchase already has 2 paid installments, so it can't be shortened below that",
      );
    });

    it("refuses a total below what was paid", () => {
      expect(() => purchase().reschedule(parcelas, { totalAmount: 500 })).toThrow(
        /less than the amount already paid/,
      );
    });

    it("needs the total to match what was paid when every slot is paid", () => {
      expect(() =>
        purchase().reschedule(parcelas, { numInstallments: 1, totalAmount: 1500 }),
      ).toThrow("Every installment is already paid, so the total has to match what was paid");
      expect(purchase().reschedule(parcelas, { numInstallments: 1, totalAmount: 1000 })).toEqual(
        expect.objectContaining({ tailCount: 0, tailAmount: 0 }),
      );
    });

    it("refuses a tail worth nothing", () => {
      expect(() => purchase().reschedule(parcelas, { totalAmount: 1000 })).toThrow(
        "The remaining installments would be worth nothing — lower the number of installments instead",
      );
    });

    it("refuses a purchase without parcelas", () => {
      expect(() => purchase().reschedule([], {})).toThrow(
        new DomainRuleViolation("This purchase has no installments to reschedule"),
      );
    });
  });

  describe("assertCanRemoveParcelas", () => {
    it("allows removing some of the parcelas", () => {
      expect(() => real().assertCanRemoveParcelas(2, 12)).not.toThrow();
    });

    it("refuses removing none", () => {
      expect(() => real().assertCanRemoveParcelas(0, 12)).toThrow("No installments matched");
    });

    it("refuses removing every parcela", () => {
      expect(() => real().assertCanRemoveParcelas(12, 12)).toThrow(
        "That would remove every installment — delete the purchase instead",
      );
    });
  });
});
