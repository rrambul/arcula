import { Prisma } from "@arcula/database";
import { isTransientDatabaseError } from "./transient-error";

const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError("failed", { code, clientVersion: "6" });
const connectError = (errorCode?: string) =>
  new Prisma.PrismaClientInitializationError("Could not connect", "6", errorCode);

describe("isTransientDatabaseError", () => {
  it.each(["P1001", "P1002", "P1008", "P1017", "P2024", "P2028", "P2034"])(
    "is true for %s",
    (code) => {
      expect(isTransientDatabaseError(prismaError(code))).toBe(true);
    },
  );

  it.each(["P1001", "P1002", "P1008", "P1017"])(
    "is true when the client could not connect with %s (the server out of reach)",
    (code) => {
      expect(isTransientDatabaseError(connectError(code))).toBe(true);
    },
  );

  it.each([
    ["wrong credentials", "P1000"],
    ["a missing database", "P1003"],
    ["a bad connection string", "P1013"],
    ["no code at all", undefined],
  ])("is false when the client could not connect for %s", (_case, code) => {
    expect(isTransientDatabaseError(connectError(code))).toBe(false);
  });

  it("is false for errors that retrying would not fix", () => {
    expect(isTransientDatabaseError(prismaError("P2002"))).toBe(false);
    expect(isTransientDatabaseError(prismaError("P2025"))).toBe(false);
    expect(isTransientDatabaseError(new Error("P2028"))).toBe(false);
    expect(isTransientDatabaseError({ code: "P2028" })).toBe(false);
    expect(isTransientDatabaseError(undefined)).toBe(false);
  });
});
