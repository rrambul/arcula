import { DomainRuleViolation } from "../../../../shared/domain/domain-rule-violation";
import { CategoryEntity, CategoryProps } from "./category.entity";

describe("CategoryEntity", () => {
  const baseProps: CategoryProps = {
    id: "cat-1",
    userId: "user-1",
    budgetGroupId: null,
    name: "Food",
    type: "EXPENSE" as any,
    icon: "utensils",
    color: "#FF6B6B",
    starterKey: null,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
  };

  it("exposes all props via getters", () => {
    const entity = new CategoryEntity(baseProps);

    expect(entity.id).toBe("cat-1");
    expect(entity.userId).toBe("user-1");
    expect(entity.name).toBe("Food");
    expect(entity.type).toBe("EXPENSE");
    expect(entity.icon).toBe("utensils");
    expect(entity.color).toBe("#FF6B6B");
    expect(entity.createdAt).toEqual(new Date("2026-01-01"));
    expect(entity.updatedAt).toEqual(new Date("2026-01-01"));
  });

  it("update() modifies mutable props", () => {
    const entity = new CategoryEntity(baseProps);
    entity.update({ name: "Transport", icon: "car", color: "#3498DB" });

    expect(entity.name).toBe("Transport");
    expect(entity.icon).toBe("car");
    expect(entity.color).toBe("#3498DB");
    expect(entity.type).toBe("EXPENSE");
  });

  it("update() can change type", () => {
    const entity = new CategoryEntity(baseProps);
    entity.update({ type: "RECEIVABLE" as any });

    expect(entity.type).toBe("RECEIVABLE");
  });

  it("update() with undefined values does not change props", () => {
    const entity = new CategoryEntity(baseProps);
    entity.update({});

    expect(entity.name).toBe("Food");
    expect(entity.icon).toBe("utensils");
    expect(entity.color).toBe("#FF6B6B");
  });

  it("returns a plain object via toPlain()", () => {
    const entity = new CategoryEntity(baseProps);
    const plain = entity.toPlain();

    expect(plain).toEqual(baseProps);
  });

  it("toPlain() reflects updates", () => {
    const entity = new CategoryEntity(baseProps);
    entity.update({ name: "Updated" });
    const plain = entity.toPlain();

    expect(plain.name).toBe("Updated");
  });

  describe("edit", () => {
    it("patches name, type, icon and color", () => {
      expect(
        new CategoryEntity(baseProps).edit({
          name: "Meals",
          type: "EXPENSE" as any,
          icon: "pizza",
          color: "#000000",
        }),
      ).toEqual({ name: "Meals", type: "EXPENSE", icon: "pizza", color: "#000000" });
    });

    it("leaves the icon and color alone when the edit sends null", () => {
      expect(new CategoryEntity(baseProps).edit({ icon: null, color: null })).toEqual({
        name: undefined,
        type: undefined,
        icon: undefined,
        color: undefined,
      });
    });

    it("keeps a system category's name and type, but lets its icon and color change", () => {
      const system = new CategoryEntity({ ...baseProps, name: "Investimentos" });
      expect(
        system.edit({ name: "Other", type: "RECEIVABLE" as any, icon: "chart", color: "#111111" }),
      ).toEqual({ name: undefined, type: undefined, icon: "chart", color: "#111111" });
    });

    it("makes a renamed starter the user's own: its name stops following the language", () => {
      const starter = new CategoryEntity({ ...baseProps, starterKey: "food" });
      expect(starter.edit({ name: "Groceries" })).toEqual(
        expect.objectContaining({ name: "Groceries", starterKey: null }),
      );
    });

    it("keeps a starter a starter when the edit sends its name back unchanged", () => {
      const starter = new CategoryEntity({ ...baseProps, starterKey: "food" });
      expect(starter.edit({ name: "Food", icon: "🥗" })).not.toHaveProperty("starterKey");
      expect(starter.edit({ icon: "🥗" })).not.toHaveProperty("starterKey");
    });

    it("reads a missing starter key as none", () => {
      const withoutKey: CategoryProps = { ...baseProps };
      delete withoutKey.starterKey;
      expect(new CategoryEntity(withoutKey).starterKey).toBeNull();
      expect(new CategoryEntity(withoutKey).edit({ name: "Meals" })).not.toHaveProperty(
        "starterKey",
      );
    });

    it("takes a category that becomes income out of its budget", () => {
      const budgeted = new CategoryEntity({ ...baseProps, budgetGroupId: "bg-1" });
      expect(budgeted.edit({ type: "RECEIVABLE" as any })).toEqual(
        expect.objectContaining({ type: "RECEIVABLE", budgetGroupId: null }),
      );
    });

    it("leaves the budget of an income category, or of one in no budget, alone", () => {
      const income = new CategoryEntity({
        ...baseProps,
        type: "RECEIVABLE" as any,
        budgetGroupId: "bg-1",
      });
      expect(income.edit({ type: "RECEIVABLE" as any })).not.toHaveProperty("budgetGroupId");
      expect(new CategoryEntity(baseProps).edit({ type: "RECEIVABLE" as any })).not.toHaveProperty(
        "budgetGroupId",
      );
    });
  });

  describe("moving transactions on delete", () => {
    const food = () => new CategoryEntity(baseProps);

    it("refuses the category itself as the target", () => {
      expect(() => food().assertMoveTargetId("cat-1")).toThrow(
        new DomainRuleViolation("Choose another category to move the transactions to"),
      );
      expect(() => food().assertCanMoveTransactionsTo(food())).toThrow(DomainRuleViolation);
      expect(() => food().assertMoveTargetId("cat-2")).not.toThrow();
    });

    it("moves only to a category of the same type", () => {
      const groceries = new CategoryEntity({ ...baseProps, id: "cat-2", name: "Groceries" });
      const salary = new CategoryEntity({ ...baseProps, id: "cat-3", type: "RECEIVABLE" as any });

      expect(() => food().assertCanMoveTransactionsTo(groceries)).not.toThrow();
      expect(() => food().assertCanMoveTransactionsTo(salary)).toThrow(
        "Transactions can only move to a category of the same type",
      );
    });
  });
});
