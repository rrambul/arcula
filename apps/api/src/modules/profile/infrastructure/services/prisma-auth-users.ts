import { Injectable } from "@nestjs/common";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import { ADMIN_LOCK_KEY } from "../../../auth/infrastructure/repositories/prisma-user.repository";
import type { IAuthUsers } from "../../domain/repositories/auth-users.interface";

@Injectable()
export class PrismaAuthUsers implements IAuthUsers {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async isLastAdminWithOthers(userId: string): Promise<boolean> {
    const db = this.uow.client;
    const user = await db.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (user?.role !== "ADMIN") return false;
    const [otherAdmins, otherUsers] = await Promise.all([
      db.user.count({ where: { role: "ADMIN", disabledAt: null, id: { not: userId } } }),
      db.user.count({ where: { id: { not: userId } } }),
    ]);
    return otherAdmins === 0 && otherUsers > 0;
  }

  async lockAdministration(): Promise<void> {
    await this.uow.client.$executeRaw`SELECT pg_advisory_xact_lock(${ADMIN_LOCK_KEY})`;
  }

  async delete(userId: string): Promise<void> {
    await this.uow.client.user.deleteMany({ where: { id: userId } });
  }
}
