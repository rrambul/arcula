import { Prisma } from "@arcula/database";
import { isTransientDatabaseError } from "./transient-error";

const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError("failed", { code, clientVersion: "6" });

describe("isTransientDatabaseError", () => {
  it.each(["P1001", "P1002", "P1008", "P1017", "P2024", "P2028", "P2034"])(
    "is true for %s",
    (code) => {
      expect(isTransientDatabaseError(prismaError(code))).toBe(true);
    },
  );

  it("is true when the client could not connect at all", () => {
    const error = new Prisma.PrismaClientInitializationError("Can't reach database server", "6");
    expect(isTransientDatabaseError(error)).toBe(true);
  });

  it("is false for errors that retrying would not fix", () => {
    expect(isTransientDatabaseError(prismaError("P2002"))).toBe(false);
    expect(isTransientDatabaseError(prismaError("P2025"))).toBe(false);
    expect(isTransientDatabaseError(new Error("P2028"))).toBe(false);
    expect(isTransientDatabaseError({ code: "P2028" })).toBe(false);
    expect(isTransientDatabaseError(undefined)).toBe(false);
  });
});
