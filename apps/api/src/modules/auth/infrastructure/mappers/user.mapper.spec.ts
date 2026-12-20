import { UserRole } from "@arcula/shared-types";
import { UserMapper } from "./user.mapper";

describe("UserMapper", () => {
  it("maps a Prisma user to the domain entity", () => {
    const createdAt = new Date("2026-01-01T00:00:00Z");
    const disabledAt = new Date("2026-02-01T00:00:00Z");
    const user = UserMapper.toDomain({
      id: "user-1",
      email: "ana@example.com",
      passwordHash: "hash",
      role: "MEMBER",
      disabledAt,
      createdAt,
      updatedAt: createdAt,
    } as any);

    expect(user.id).toBe("user-1");
    expect(user.email).toBe("ana@example.com");
    expect(user.passwordHash).toBe("hash");
    expect(user.role).toBe(UserRole.MEMBER);
    expect(user.disabledAt).toBe(disabledAt);
    expect(user.createdAt).toBe(createdAt);
  });
});
