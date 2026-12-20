import { UserRole } from "@arcula/shared-types";
import { UserEntity } from "./user.entity";

describe("UserEntity", () => {
  const createdAt = new Date("2026-01-01T00:00:00Z");
  const props = {
    id: "user-1",
    email: "ana@example.com",
    passwordHash: "$argon2id$hash",
    role: UserRole.ADMIN,
    disabledAt: null,
    createdAt,
  };

  it("exposes its props through getters", () => {
    const user = new UserEntity(props);
    expect(user.id).toBe("user-1");
    expect(user.email).toBe("ana@example.com");
    expect(user.passwordHash).toBe("$argon2id$hash");
    expect(user.role).toBe(UserRole.ADMIN);
    expect(user.disabledAt).toBeNull();
    expect(user.createdAt).toBe(createdAt);
    expect(user.isDisabled).toBe(false);
  });

  it("is disabled when disabledAt is set", () => {
    const disabledAt = new Date();
    const user = new UserEntity({ ...props, disabledAt });
    expect(user.isDisabled).toBe(true);
    expect(user.disabledAt).toBe(disabledAt);
  });

  it("never shows the password hash in its public form", () => {
    expect(new UserEntity(props).toPublic()).toEqual({
      id: "user-1",
      email: "ana@example.com",
      role: UserRole.ADMIN,
    });
  });
});
