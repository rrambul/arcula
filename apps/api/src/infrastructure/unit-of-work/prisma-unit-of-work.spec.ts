import { PrismaUnitOfWork } from "./prisma-unit-of-work";

describe("PrismaUnitOfWork", () => {
  const tx = { name: "tx-client" };
  let mockPrisma: any;
  let uow: PrismaUnitOfWork;

  beforeEach(() => {
    mockPrisma = {
      name: "shared-client",
      $transaction: jest.fn((work: (client: unknown) => Promise<unknown>) => work(tx)),
    };
    uow = new PrismaUnitOfWork(mockPrisma);
  });

  it("hands out the shared client outside a unit of work", () => {
    expect(uow.client).toBe(mockPrisma);
  });

  it("hands out the transaction client inside a unit of work", async () => {
    const seen = await uow.run(async () => uow.client);

    expect(seen).toBe(tx);
    expect(mockPrisma.$transaction).toHaveBeenCalledWith(expect.any(Function), { timeout: 15_000 });
  });

  it("returns what the work returns", async () => {
    await expect(uow.run(async () => 42)).resolves.toBe(42);
  });

  it("joins the outer transaction instead of opening a nested one", async () => {
    const inner = await uow.run(() => uow.run(async () => uow.client));

    expect(inner).toBe(tx);
    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it("goes back to the shared client once the work ends", async () => {
    await uow.run(async () => undefined);
    expect(uow.client).toBe(mockPrisma);
  });

  it("keeps concurrent units of work apart", async () => {
    const txA = { name: "a" };
    const txB = { name: "b" };
    mockPrisma.$transaction
      .mockImplementationOnce((work: (c: unknown) => Promise<unknown>) => work(txA))
      .mockImplementationOnce((work: (c: unknown) => Promise<unknown>) => work(txB));

    const pause = () => new Promise((resolve) => setImmediate(resolve));
    const [a, b] = await Promise.all([
      uow.run(async () => {
        await pause();
        return uow.client;
      }),
      uow.run(async () => {
        await pause();
        return uow.client;
      }),
    ]);

    expect(a).toBe(txA);
    expect(b).toBe(txB);
  });

  it("passes a failure through so the transaction rolls back", async () => {
    await expect(
      uow.run(async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
  });

  describe("transaction", () => {
    it("hands the work the transaction client", async () => {
      const seen = await uow.transaction(async (db) => db);
      expect(seen).toBe(tx);
    });

    it("joins an open unit of work", async () => {
      await uow.run(() => uow.transaction(async () => undefined));
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    });
  });

  describe("batch", () => {
    it("sends one batch transaction built on the shared client outside a unit of work", async () => {
      mockPrisma.$transaction.mockImplementationOnce(async (queries: unknown[]) => queries);
      const build = jest.fn((db: any) => [`${db.name}:a`, `${db.name}:b`] as any);

      await uow.batch(build);

      expect(build).toHaveBeenCalledWith(mockPrisma);
      expect(mockPrisma.$transaction).toHaveBeenCalledWith(["shared-client:a", "shared-client:b"]);
    });

    it("runs the queries in order on the open transaction inside a unit of work", async () => {
      const order: string[] = [];
      const query = (name: string) =>
        ({
          then: (resolve: (v: string) => void) => {
            order.push(name);
            resolve(name);
          },
        }) as any;

      await uow.run(() => uow.batch(() => [query("first"), query("second")]));

      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
      expect(order).toEqual(["first", "second"]);
    });
  });
});
