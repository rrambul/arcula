import type { User as PrismaUser } from "@arcula/database";
import { UserEntity } from "../../domain/entities/user.entity";
import { USER_ROLE_FROM_DB } from "../../../../infrastructure/prisma/enum-mapping";

export const UserMapper = {
  toDomain: (raw: PrismaUser): UserEntity =>
    new UserEntity({
      id: raw.id,
      email: raw.email,
      passwordHash: raw.passwordHash,
      role: USER_ROLE_FROM_DB[raw.role],
      disabledAt: raw.disabledAt,
      createdAt: raw.createdAt,
    }),
};
