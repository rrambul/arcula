import { Global, Module } from "@nestjs/common";
import { PrismaUnitOfWork } from "./prisma-unit-of-work";
import { UNIT_OF_WORK } from "./unit-of-work";

/**
 * Global for the same reason OwnershipModule is, and it has to be one
 * instance: the use case that opens a transaction and the repositories that
 * join it must share the same AsyncLocalStorage. Feature modules still import
 * it explicitly so they compile in isolation.
 */
@Global()
@Module({
  providers: [PrismaUnitOfWork, { provide: UNIT_OF_WORK, useExisting: PrismaUnitOfWork }],
  exports: [PrismaUnitOfWork, UNIT_OF_WORK],
})
export class UnitOfWorkModule {}
