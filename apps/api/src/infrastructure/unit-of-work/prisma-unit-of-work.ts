import { AsyncLocalStorage } from "node:async_hooks";
import { Injectable } from "@nestjs/common";
import type { Prisma } from "@arcula/database";
import { PrismaService } from "../prisma/prisma.service";
import type { IUnitOfWork } from "./unit-of-work";

/**
 * An import writes hundreds of rows in one unit of work, which can take longer
 * than Prisma's 5s default on a slow connection. Keep calls to other services
 * out of a unit of work: they would hold its locks and connection while they
 * wait.
 */
const TRANSACTION_TIMEOUT_MS = 15_000;

/**
 * The Prisma unit of work. The open transaction client is kept in
 * AsyncLocalStorage, which follows the async call chain of one request and
 * never leaks into another, so concurrent requests each see only their own.
 */
@Injectable()
export class PrismaUnitOfWork implements IUnitOfWork {
  private readonly active = new AsyncLocalStorage<Prisma.TransactionClient>();

  constructor(private readonly prisma: PrismaService) {}

  run<T>(work: () => Promise<T>): Promise<T> {
    if (this.active.getStore()) return work();
    return this.prisma.$transaction((tx) => this.active.run(tx, work), {
      timeout: TRANSACTION_TIMEOUT_MS,
    });
  }

  /**
   * The client a repository queries with: the open transaction's inside `run`,
   * the shared client everywhere else.
   */
  get client(): Prisma.TransactionClient {
    return this.active.getStore() ?? this.prisma;
  }

  /**
   * For repositories: `run` with the transaction client in hand, in place of
   * `prisma.$transaction(async (db) => ...)`. Joins the open unit of work when
   * there is one.
   */
  transaction<T>(work: (db: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.run(() => work(this.client));
  }

  /**
   * For repositories: independent writes that must land together, in place of
   * `prisma.$transaction([...])`. On its own this stays one batch round-trip;
   * inside an open unit of work the queries run in order on its transaction.
   * Prisma queries are lazy, so building them does not start them.
   */
  async batch(
    build: (db: Prisma.TransactionClient) => Prisma.PrismaPromise<unknown>[],
  ): Promise<void> {
    const tx = this.active.getStore();
    if (!tx) {
      await this.prisma.$transaction(build(this.prisma));
      return;
    }
    for (const query of build(tx)) await query;
  }
}
