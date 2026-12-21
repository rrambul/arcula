import { Prisma } from "@arcula/database";
import { nullIfMissing } from "./missing-row";

const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError("failed", { code, clientVersion: "6" });

describe("nullIfMissing", () => {
  it("passes the written row through", async () => {
    await expect(nullIfMissing(Promise.resolve({ id: "a" }))).resolves.toEqual({ id: "a" });
  });

  it("answers null when no row matched (P2025)", async () => {
    await expect(nullIfMissing(Promise.reject(prismaError("P2025")))).resolves.toBeNull();
  });

  it("rethrows any other error", async () => {
    const unique = prismaError("P2002");
    await expect(nullIfMissing(Promise.reject(unique))).rejects.toBe(unique);
    const other = new Error("connection lost");
    await expect(nullIfMissing(Promise.reject(other))).rejects.toBe(other);
  });
});
