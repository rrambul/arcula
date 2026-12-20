import { NotFoundException } from "@nestjs/common";
import { UserRole } from "@arcula/shared-types";
import { UserEntity } from "../../domain/entities/user.entity";
import { GetMeUseCase } from "./get-me.use-case";

describe("GetMeUseCase", () => {
  let users: { findById: jest.Mock };
  let useCase: GetMeUseCase;

  beforeEach(() => {
    users = { findById: jest.fn() };
    useCase = new GetMeUseCase(users as any);
  });

  it("returns the public form of the user", async () => {
    users.findById.mockResolvedValue(
      new UserEntity({
        id: "user-1",
        email: "ana@example.com",
        passwordHash: "hash",
        role: UserRole.ADMIN,
        disabledAt: null,
        createdAt: new Date(),
      }),
    );
    await expect(useCase.execute("user-1")).resolves.toEqual({
      id: "user-1",
      email: "ana@example.com",
      role: UserRole.ADMIN,
    });
    expect(users.findById).toHaveBeenCalledWith("user-1");
  });

  it("answers 404 for a missing user", async () => {
    users.findById.mockResolvedValue(null);
    await expect(useCase.execute("ghost")).rejects.toThrow(NotFoundException);
  });
});
