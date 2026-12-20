import { Injectable } from "@nestjs/common";
import { Prisma } from "@arcula/database";
import type { UserRole } from "@arcula/shared-types";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import { USER_ROLE_FROM_DB } from "../../../../infrastructure/prisma/enum-mapping";
import type { UserEntity } from "../../domain/entities/user.entity";
import { EmailTakenError } from "../../domain/errors";
import type {
  IUserRepository,
  NewUser,
  UserListRow,
} from "../../domain/repositories/user.repository.interface";
import { UserMapper } from "../mappers/user.mapper";

/** Any fixed number works: it only has to be the same for every setup request. */
export const SETUP_LOCK_KEY = 7_241_901;
/** The same lock for every change to who administers the install. */
export const ADMIN_LOCK_KEY = 7_241_902;

@Injectable()
export class PrismaUserRepository implements IUserRepository {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async findById(id: string): Promise<UserEntity | null> {
    const row = await this.uow.client.user.findUnique({ where: { id } });
    return row ? UserMapper.toDomain(row) : null;
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    const row = await this.uow.client.user.findUnique({ where: { email } });
    return row ? UserMapper.toDomain(row) : null;
  }

  count(): Promise<number> {
    return this.uow.client.user.count();
  }

  createFirstAdmin(data: Omit<NewUser, "role">): Promise<UserEntity | null> {
    return this.uow.transaction(async (db) => {
      // Held until the transaction ends: a second setup waits here, then sees
      // the first one's user and gives up.
      await db.$executeRaw`SELECT pg_advisory_xact_lock(${SETUP_LOCK_KEY})`;
      if ((await db.user.count()) > 0) return null;
      const row = await db.user.create({
        data: {
          email: data.email,
          passwordHash: data.passwordHash,
          role: "ADMIN",
          profile: { create: { displayName: data.displayName } },
        },
      });
      return UserMapper.toDomain(row);
    });
  }

  async create(data: NewUser): Promise<UserEntity> {
    try {
      const row = await this.uow.client.user.create({
        data: {
          email: data.email,
          passwordHash: data.passwordHash,
          role: data.role,
          profile: { create: { displayName: data.displayName } },
        },
      });
      return UserMapper.toDomain(row);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new EmailTakenError();
      }
      throw error;
    }
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.uow.client.user.update({ where: { id }, data: { passwordHash } });
  }

  async invalidateAccessTokens(id: string, at: Date): Promise<void> {
    await this.uow.client.user.update({ where: { id }, data: { tokensValidAfter: at } });
  }

  async list(): Promise<UserListRow[]> {
    const rows = await this.uow.client.user.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        email: true,
        role: true,
        disabledAt: true,
        createdAt: true,
        profile: { select: { displayName: true } },
      },
    });
    return rows.map((row) => ({
      id: row.id,
      email: row.email,
      displayName: row.profile?.displayName ?? row.email,
      role: USER_ROLE_FROM_DB[row.role],
      disabledAt: row.disabledAt,
      createdAt: row.createdAt,
    }));
  }

  async setRole(id: string, role: UserRole): Promise<void> {
    await this.uow.client.user.update({ where: { id }, data: { role } });
  }

  async setDisabledAt(id: string, at: Date | null): Promise<void> {
    await this.uow.client.user.update({ where: { id }, data: { disabledAt: at } });
  }

  async lockAdministration(): Promise<void> {
    await this.uow.client.$executeRaw`SELECT pg_advisory_xact_lock(${ADMIN_LOCK_KEY})`;
  }

  countActiveAdmins(exceptId: string): Promise<number> {
    return this.uow.client.user.count({
      where: { role: "ADMIN", disabledAt: null, id: { not: exceptId } },
    });
  }

  async delete(id: string): Promise<void> {
    await this.uow.client.user.deleteMany({ where: { id } });
  }
}
