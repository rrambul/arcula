import { PrismaCreditCardRepository } from "./prisma-credit-card.repository";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import { Decimal } from "@prisma/client/runtime/library";

describe("PrismaCreditCardRepository", () => {
  let repo: PrismaCreditCardRepository;
  let mockPrisma: any;

  const mockRecord = {
    id: "cc-1",
    userId: "user-1",
    name: "Nubank",
    brand: "Mastercard",
    creditLimit: new Decimal("10000"),
    closingDay: 5,
    dueDay: 12,
    color: "#8B5CF6",
    icon: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    mockPrisma = {
      creditCard: {
        findMany: jest.fn().mockResolvedValue([mockRecord]),
        findFirst: jest.fn().mockResolvedValue(mockRecord),
        create: jest.fn().mockResolvedValue(mockRecord),
        update: jest.fn().mockResolvedValue(mockRecord),
        delete: jest.fn().mockResolvedValue(mockRecord),
      },
    };
    repo = new PrismaCreditCardRepository(new PrismaUnitOfWork(mockPrisma));
  });

  it("findAllByUserId returns mapped entities", async () => {
    const result = await repo.findAllByUserId("user-1");
    expect(result[0]!.name).toBe("Nubank");
  });

  it("findByIdAndUserId scopes the lookup to the user and maps the record", async () => {
    const result = await repo.findByIdAndUserId("cc-1", "user-1");
    expect(mockPrisma.creditCard.findFirst).toHaveBeenCalledWith({
      where: { id: "cc-1", userId: "user-1" },
    });
    expect(result!.name).toBe("Nubank");
    expect(result!.creditLimit).toBe(10000);
  });

  it("findByIdAndUserId returns null when not found", async () => {
    mockPrisma.creditCard.findFirst.mockResolvedValue(null);
    const result = await repo.findByIdAndUserId("cc-x", "user-1");
    expect(result).toBeNull();
  });

  it("create calls prisma and returns entity", async () => {
    const data = {
      userId: "user-1",
      name: "New",
      brand: null,
      creditLimit: 5000,
      closingDay: 10,
      dueDay: 15,
      color: null,
      icon: null,
    };
    const result = await repo.create(data);
    expect(mockPrisma.creditCard.create).toHaveBeenCalled();
    expect(result.id).toBe("cc-1");
  });

  it("update calls prisma and returns entity", async () => {
    const result = await repo.update("cc-1", "user-1", { name: "Updated" });
    expect(mockPrisma.creditCard.update).toHaveBeenCalled();
    expect(result!.id).toBe("cc-1");
  });

  it("delete calls prisma", async () => {
    await repo.delete("cc-1", "user-1");
    expect(mockPrisma.creditCard.delete).toHaveBeenCalledWith({
      where: { id: "cc-1", userId: "user-1" },
    });
  });
});
