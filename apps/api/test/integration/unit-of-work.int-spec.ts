import { createUser, prisma, resetDatabase, uow } from "./database";

describe("PrismaUnitOfWork on Postgres", () => {
  beforeEach(resetDatabase);
  afterAll(() => prisma.$disconnect());

  const categoryCount = (userId: string) => prisma.category.count({ where: { userId } });
  const addCategory = (userId: string, name: string) =>
    uow.client.category.create({ data: { userId, name, type: "EXPENSE" } });

  it("commits every write of the work together", async () => {
    const userId = await createUser();

    await uow.run(async () => {
      await addCategory(userId, "A");
      await addCategory(userId, "B");
    });

    expect(await categoryCount(userId)).toBe(2);
  });

  it("rolls every write back when the work throws", async () => {
    const userId = await createUser();

    await expect(
      uow.run(async () => {
        await addCategory(userId, "A");
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");

    expect(await categoryCount(userId)).toBe(0);
  });

  it("joins a nested run to the outer one, so the outer failure undoes it", async () => {
    const userId = await createUser();

    await expect(
      uow.run(async () => {
        await uow.run(() => addCategory(userId, "inner"));
        await addCategory(userId, "outer");
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");

    expect(await categoryCount(userId)).toBe(0);
  });

  it("keeps a batch atomic outside a run", async () => {
    const userId = await createUser();

    await expect(
      uow.batch((db) => [
        db.category.create({ data: { userId, name: "A", type: "EXPENSE" } }),
        // No such profile: the foreign key fails the second write.
        db.category.create({
          data: { userId: "00000000-0000-0000-0000-000000000000", name: "B", type: "EXPENSE" },
        }),
      ]),
    ).rejects.toThrow();

    expect(await categoryCount(userId)).toBe(0);
  });
});
