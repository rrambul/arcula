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
});
