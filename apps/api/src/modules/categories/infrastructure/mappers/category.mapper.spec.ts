import { CategoryMapper } from "./category.mapper";

describe("CategoryMapper", () => {
  const now = new Date();

  const basePrismaCategory = {
    id: "cat-1",
    userId: "user-1",
    budgetGroupId: null,
    name: "Food",
    type: "EXPENSE",
    icon: "utensils",
    color: "#FF6B6B",
    createdAt: now,
    updatedAt: now,
  };

  it("maps Prisma record to domain entity", () => {
    const entity = CategoryMapper.toDomain(basePrismaCategory as any);

    expect(entity.id).toBe("cat-1");
    expect(entity.userId).toBe("user-1");
    expect(entity.name).toBe("Food");
    expect(entity.type).toBe("EXPENSE");
    expect(entity.icon).toBe("utensils");
    expect(entity.color).toBe("#FF6B6B");
  });

  it("handles null icon and color", () => {
    const entity = CategoryMapper.toDomain({
      ...basePrismaCategory,
      icon: null,
      color: null,
    } as any);

    expect(entity.icon).toBeNull();
    expect(entity.color).toBeNull();
  });

  it("produces a valid toPlain() output", () => {
    const entity = CategoryMapper.toDomain(basePrismaCategory as any);
    const plain = entity.toPlain();

    expect(plain.id).toBe("cat-1");
    expect(plain.name).toBe("Food");
  });
});
