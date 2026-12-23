import { randomUUID } from "node:crypto";
import {
  Global,
  Injectable,
  Module,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
} from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { SchedulerRegistry } from "@nestjs/schedule";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { prisma, resetDatabase, createUser } from "./database";
import { AuthConfig } from "../../src/infrastructure/auth/auth-config";
import { AccessTokens } from "../../src/infrastructure/auth/access-tokens";
import { ActiveUsers } from "../../src/infrastructure/auth/active-users";

/**
 * Every endpoint that takes an id answers 404 when the id belongs to another
 * user, and leaves that user's data as it was. The self-hosted fork serves
 * several users from one database with no RLS, so the API's own `userId`
 * filters are the only wall between them; this suite walks every route that
 * takes an id (in the path or the body) against the real AppModule.
 */

// Boot the app on the throwaway database only, with every outside service off.
// Real values from apps/api/.env must never apply here: ConfigModule does not
// override a variable that is already set, even to an empty string.
const testUrl = process.env.INTEGRATION_DATABASE_URL!;
Object.assign(process.env, {
  DATABASE_URL: testUrl,
  DIRECT_URL: testUrl,
  AUTH_SECRET: "integration-test-secret-that-is-long-enough",
  APP_URL: "http://localhost:3000",
  SMTP_URL: "",
  AI_PROVIDER: "",
  ANTHROPIC_API_KEY: "",
  GOOGLE_CLIENT_ID: "",
  GOOGLE_CLIENT_SECRET: "",
  GOOGLE_REDIRECT_URI: "",
  GOOGLE_TOKEN_ENCRYPTION_KEY: "",
  BACKUP_ENCRYPTION_KEY: "",
  MARKET_RATES: "off",
  SENTRY_DSN: "",
});

/** Stands in for the JWT guard: `Authorization: Bearer <userId>:<n>`. */
@Injectable()
class HeaderAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const token = /^Bearer ([0-9a-f-]{36}):\d+$/.exec(req.headers.authorization ?? "");
    if (!token) throw new UnauthorizedException();
    req.userId = token[1];
    return true;
  }
}

@Global()
@Module({
  providers: [
    { provide: APP_GUARD, useClass: HeaderAuthGuard },
    AuthConfig,
    AccessTokens,
    ActiveUsers,
  ],
  exports: [AuthConfig, AccessTokens, ActiveUsers],
})
class TestAuthModule {}

// Unset until beforeAll boots it; afterAll still runs when the boot fails.
let app: INestApplication | undefined;
let tokenCounter = 0;

/**
 * A request as `userId`. Each one carries a new token, so the per-token rate
 * limit (10 requests a second) never trips mid-suite.
 */
function as(userId: string) {
  const auth = () => `Bearer ${userId}:${++tokenCounter}`;
  if (!app) throw new Error("The app did not boot");
  const server = app.getHttpServer();
  return {
    get: (path: string) => request(server).get(`/api${path}`).set("Authorization", auth()),
    post: (path: string, body: object = {}) =>
      request(server).post(`/api${path}`).set("Authorization", auth()).send(body),
    patch: (path: string, body: object = {}) =>
      request(server).patch(`/api${path}`).set("Authorization", auth()).send(body),
    delete: (path: string) => request(server).delete(`/api${path}`).set("Authorization", auth()),
  };
}

/** POSTs as `userId`, fails the test on anything but 201, and returns the body. */
async function create(userId: string, path: string, body: object): Promise<any> {
  const res = await as(userId).post(path, body);
  if (res.status !== 201) {
    throw new Error(`Seeding POST ${path} answered ${res.status}: ${JSON.stringify(res.body)}`);
  }
  return res.body;
}

/** Every row the user owns, per table: the "nothing changed" check compares two of these. */
async function snapshotOf(userId: string) {
  const where = { where: { userId } };
  const [
    categories,
    creditCards,
    transactions,
    installmentPurchases,
    investments,
    movements,
    funds,
    wishlist,
    purchaseLists,
    purchaseListItems,
    budgetGroups,
    monthlyTargets,
    memories,
    threads,
    actions,
    sessions,
  ] = await Promise.all([
    prisma.category.findMany({ ...where, orderBy: { id: "asc" } }),
    prisma.creditCard.findMany({ ...where, orderBy: { id: "asc" } }),
    prisma.transaction.findMany({ ...where, orderBy: { id: "asc" } }),
    prisma.installmentPurchase.findMany({ ...where, orderBy: { id: "asc" } }),
    prisma.investment.findMany({ ...where, orderBy: { id: "asc" } }),
    prisma.investmentMovement.findMany({
      where: { investment: { userId } },
      orderBy: { id: "asc" },
    }),
    prisma.fund.findMany({ ...where, orderBy: { id: "asc" } }),
    prisma.purchaseWishlistItem.findMany({ ...where, orderBy: { id: "asc" } }),
    prisma.purchaseList.findMany({ ...where, orderBy: { id: "asc" } }),
    prisma.purchaseListItem.findMany({ ...where, orderBy: { id: "asc" } }),
    prisma.budgetGroup.findMany({ ...where, orderBy: { id: "asc" } }),
    prisma.budgetGroupMonthlyTarget.findMany({
      where: { budgetGroup: { userId } },
      orderBy: { id: "asc" },
    }),
    prisma.assistantMemory.findMany({ ...where, orderBy: { id: "asc" } }),
    prisma.chatThread.findMany({ ...where, orderBy: { id: "asc" } }),
    prisma.proposedAction.findMany({ ...where, orderBy: { id: "asc" } }),
    prisma.refreshToken.findMany({ ...where, orderBy: { id: "asc" } }),
  ]);
  return {
    categories,
    creditCards,
    transactions,
    installmentPurchases,
    investments,
    movements,
    funds,
    wishlist,
    purchaseLists,
    purchaseListItems,
    budgetGroups,
    monthlyTargets,
    memories,
    threads,
    actions,
    sessions,
  };
}

interface Owned {
  categoryId: string;
  incomeCategoryId: string;
  creditCardId: string;
  transactionId: string;
  recurringGroupId: string;
  purchaseId: string;
  investmentId: string;
  movementId: string;
  fundId: string;
  wishlistItemId: string;
  purchaseListId: string;
  purchaseListItemId: string;
  budgetGroupId: string;
  memoryId: string;
  threadId: string;
  actionId: string;
  sessionId: string;
}

/** One of everything a user can own, created the way the app creates it. */
async function seed(userId: string): Promise<Owned> {
  const category = await create(userId, "/categories", { name: "Casa", type: "EXPENSE" });
  const income = await create(userId, "/categories", { name: "Salário", type: "RECEIVABLE" });
  const card = await create(userId, "/credit-cards", {
    name: "Card",
    creditLimit: 5000,
    closingDay: 1,
    dueDay: 10,
  });
  const fund = await create(userId, "/funds", {
    name: "Trip",
    amount: 100,
    date: "2026-11-01",
  });
  const transaction = await create(userId, "/transactions", {
    categoryId: category.id,
    creditCardId: card.id,
    title: "Groceries",
    amount: 50,
    date: "2026-11-05",
    type: "EXPENSE",
    status: "PLANNED",
  });
  const recurring = await create(userId, "/transactions", {
    categoryId: category.id,
    title: "Rent",
    amount: 1000,
    date: "2026-11-01",
    type: "EXPENSE",
    status: "PLANNED",
    recurrenceFrequency: "MONTHLY",
    recurrenceEndDate: "2027-01-01",
  });
  const purchase = await create(userId, "/installment-purchases", {
    categoryId: category.id,
    creditCardId: card.id,
    title: "Laptop",
    totalAmount: 3000,
    numInstallments: 3,
    firstInstallmentDate: "2026-11-10",
  });
  const investment = await create(userId, "/investments", {
    name: "CDB",
    type: "FIXED_INCOME",
    amount: 1000,
    date: "2026-11-01",
  });
  const movement = await create(userId, `/investments/${investment.id}/movements`, {
    type: "APORTE",
    amount: 200,
    date: "2026-11-15",
  });
  await create(userId, `/funds/${fund.id}/contributions`, { amount: 50, date: "2026-11-20" });
  const wishlistItem = await create(userId, "/purchase-wishlist", {
    title: "Bike",
    price: 800,
    plannedDate: "2026-12-01",
  });
  const purchaseList = await create(userId, "/purchase-lists", { name: "Party supplies" });
  const listWithItem = await create(userId, `/purchase-lists/${purchaseList.id}/items`, {
    name: "Cups",
    unitPrice: 2.5,
    quantity: 10,
  });
  const group = await create(userId, "/budget-groups", { name: "Needs", monthlyTarget: 2000 });
  const memory = await create(userId, "/chat/memories", { kind: "FACT", content: "Has a dog" });
  // No route creates a thread or a proposal without a model reply, so these two go in directly.
  const thread = await prisma.chatThread.create({ data: { userId, title: "Budget talk" } });
  const action = await prisma.proposedAction.create({
    data: {
      userId,
      threadId: thread.id,
      kind: "create_transaction",
      payload: {},
      preview: {},
      summary: "Add a transaction",
      expiresAt: new Date(Date.now() + 60 * 60_000),
    },
  });

  // A signed-in session: logging in through the API would need the real guard.
  const session = await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash: randomUUID().replace(/-/g, "").padEnd(64, "0"),
      familyId: randomUUID(),
      expiresAt: new Date(Date.now() + 60 * 60_000),
    },
  });

  const recurringGroupId: string | undefined = recurring.recurringGroupId;
  if (!recurringGroupId) throw new Error("The recurring transaction has no recurringGroupId");
  return {
    categoryId: category.id,
    incomeCategoryId: income.id,
    creditCardId: card.id,
    transactionId: transaction.id,
    recurringGroupId,
    purchaseId: purchase.id,
    investmentId: investment.id,
    movementId: movement.id,
    fundId: fund.id,
    wishlistItemId: wishlistItem.id,
    purchaseListId: purchaseList.id,
    purchaseListItemId: listWithItem.items[0].id,
    budgetGroupId: group.id,
    memoryId: memory.id,
    threadId: thread.id,
    actionId: action.id,
    sessionId: session.familyId,
  };
}

let owner: string;
let intruder: string;
let a: Owned;
let b: Owned;

beforeAll(async () => {
  // Imported here, after the environment above is in place.
  const { AppModule } = await import("../../src/app.module");
  const { AuthModule } = await import("../../src/infrastructure/auth/auth.module");
  const { PrismaService } = await import("../../src/infrastructure/prisma/prisma.service");

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideModule(AuthModule)
    .useModule(TestAuthModule)
    .compile();
  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- Nest declares its options bag as a class but takes a plain object
  const nestApp = moduleRef.createNestApplication({ logger: false });
  app = nestApp;
  nestApp.setGlobalPrefix("api");
  await nestApp.init();

  // No cron may run against the test database (backup, Drive sync, sweeps).
  const scheduler = nestApp.get(SchedulerRegistry);
  for (const job of scheduler.getCronJobs().values()) void job.stop();

  // The last line of defence: the app must be talking to the throwaway database.
  const [row] = await nestApp.get(PrismaService).$queryRaw<
    [{ db: string }]
  >`SELECT current_database() AS db`;
  if (!row.db.endsWith("_test")) throw new Error(`Refusing to run against ${row.db}`);

  await resetDatabase();
  owner = await createUser();
  intruder = await createUser();
  a = await seed(owner);
  b = await seed(intruder);
});

afterAll(async () => {
  await app?.close();
  await prisma.$disconnect();
});

type Method = "get" | "post" | "patch" | "delete";
interface Case {
  method: Method;
  path: (a: Owned, b: Owned) => string;
  body?: (a: Owned, b: Owned) => object;
}

/** Routes whose path names one of the owner's rows. */
const pathCases: Record<string, Case> = {
  "PATCH /categories/:id": {
    method: "patch",
    path: (a) => `/categories/${a.categoryId}`,
    body: () => ({ name: "Hijacked" }),
  },
  "DELETE /categories/:id": { method: "delete", path: (a) => `/categories/${a.categoryId}` },
  "DELETE /auth/sessions/:id": { method: "delete", path: (a) => `/auth/sessions/${a.sessionId}` },
  "PATCH /credit-cards/:id": {
    method: "patch",
    path: (a) => `/credit-cards/${a.creditCardId}`,
    body: () => ({ name: "Hijacked" }),
  },
  "DELETE /credit-cards/:id": { method: "delete", path: (a) => `/credit-cards/${a.creditCardId}` },
  "PATCH /transactions/:id": {
    method: "patch",
    path: (a) => `/transactions/${a.transactionId}`,
    body: () => ({ title: "Hijacked" }),
  },
  "DELETE /transactions/:id": {
    method: "delete",
    path: (a) => `/transactions/${a.transactionId}`,
  },
  "DELETE /transactions/recurring/:recurringGroupId": {
    method: "delete",
    path: (a) => `/transactions/recurring/${a.recurringGroupId}`,
  },
  "PATCH /installment-purchases/:id": {
    method: "patch",
    path: (a) => `/installment-purchases/${a.purchaseId}`,
    body: () => ({ title: "Hijacked" }),
  },
  "DELETE /installment-purchases/:id": {
    method: "delete",
    path: (a) => `/installment-purchases/${a.purchaseId}`,
  },
  "POST /installment-purchases/:id/confirm": {
    method: "post",
    path: (a) => `/installment-purchases/${a.purchaseId}/confirm`,
  },
  "POST /installment-purchases/:id/reschedule": {
    method: "post",
    path: (a) => `/installment-purchases/${a.purchaseId}/reschedule`,
    body: () => ({ numInstallments: 6 }),
  },
  "PATCH /installment-purchases/:id/transactions": {
    method: "patch",
    path: (a) => `/installment-purchases/${a.purchaseId}/transactions`,
    body: () => ({ patch: { description: "Hijacked" } }),
  },
  "POST /installment-purchases/:id/transactions/bulk-delete": {
    method: "post",
    path: (a) => `/installment-purchases/${a.purchaseId}/transactions/bulk-delete`,
  },
  "PATCH /investments/:id": {
    method: "patch",
    path: (a) => `/investments/${a.investmentId}`,
    body: () => ({ name: "Hijacked" }),
  },
  "DELETE /investments/:id": { method: "delete", path: (a) => `/investments/${a.investmentId}` },
  "POST /investments/:id/movements": {
    method: "post",
    path: (a) => `/investments/${a.investmentId}/movements`,
    body: () => ({ type: "RESGATE", amount: 100, date: "2026-11-20" }),
  },
  "POST /investments/:id/contributions": {
    method: "post",
    path: (a) => `/investments/${a.investmentId}/contributions`,
    body: () => ({ amount: 100, date: "2026-11-20" }),
  },
  "PATCH /investments/:id/movements/:movementId": {
    method: "patch",
    path: (a) => `/investments/${a.investmentId}/movements/${a.movementId}`,
    body: () => ({ amount: 1 }),
  },
  "PATCH /investments/:own/movements/:other's movementId": {
    method: "patch",
    path: (a, b) => `/investments/${b.investmentId}/movements/${a.movementId}`,
    body: () => ({ amount: 1 }),
  },
  "DELETE /investments/:id/movements/:movementId": {
    method: "delete",
    path: (a) => `/investments/${a.investmentId}/movements/${a.movementId}`,
  },
  "DELETE /investments/:own/movements/:other's movementId": {
    method: "delete",
    path: (a, b) => `/investments/${b.investmentId}/movements/${a.movementId}`,
  },
  "PATCH /funds/:id": {
    method: "patch",
    path: (a) => `/funds/${a.fundId}`,
    body: () => ({ name: "Hijacked" }),
  },
  "DELETE /funds/:id": { method: "delete", path: (a) => `/funds/${a.fundId}` },
  "POST /funds/:id/contributions": {
    method: "post",
    path: (a) => `/funds/${a.fundId}/contributions`,
    body: () => ({ amount: 10, date: "2026-11-20" }),
  },
  "PATCH /purchase-wishlist/:id": {
    method: "patch",
    path: (a) => `/purchase-wishlist/${a.wishlistItemId}`,
    body: () => ({ title: "Hijacked" }),
  },
  "DELETE /purchase-wishlist/:id": {
    method: "delete",
    path: (a) => `/purchase-wishlist/${a.wishlistItemId}`,
  },
  "POST /purchase-wishlist/:id/schedule": {
    method: "post",
    path: (a) => `/purchase-wishlist/${a.wishlistItemId}/schedule`,
    body: (_a, b) => ({ categoryId: b.categoryId }),
  },
  "GET /purchase-lists/:id": {
    method: "get",
    path: (a) => `/purchase-lists/${a.purchaseListId}`,
  },
  "PATCH /purchase-lists/:id": {
    method: "patch",
    path: (a) => `/purchase-lists/${a.purchaseListId}`,
    body: () => ({ name: "Hijacked" }),
  },
  "DELETE /purchase-lists/:id": {
    method: "delete",
    path: (a) => `/purchase-lists/${a.purchaseListId}`,
  },
  "POST /purchase-lists/:id/items": {
    method: "post",
    path: (a) => `/purchase-lists/${a.purchaseListId}/items`,
    body: () => ({ name: "Hijacked", unitPrice: 1 }),
  },
  "PATCH /purchase-lists/:id/items/reorder": {
    method: "patch",
    path: (a) => `/purchase-lists/${a.purchaseListId}/items/reorder`,
    body: (a) => ({ orderedIds: [a.purchaseListItemId] }),
  },
  "PATCH /purchase-lists/:id/items/bought": {
    method: "patch",
    path: (a) => `/purchase-lists/${a.purchaseListId}/items/bought`,
    body: () => ({ bought: true }),
  },
  "PATCH /purchase-lists/:id/items/:itemId": {
    method: "patch",
    path: (a) => `/purchase-lists/${a.purchaseListId}/items/${a.purchaseListItemId}`,
    body: () => ({ name: "Hijacked" }),
  },
  "PATCH /purchase-lists/:own/items/:other's itemId": {
    method: "patch",
    path: (a, b) => `/purchase-lists/${b.purchaseListId}/items/${a.purchaseListItemId}`,
    body: () => ({ name: "Hijacked" }),
  },
  "DELETE /purchase-lists/:id/items/:itemId": {
    method: "delete",
    path: (a) => `/purchase-lists/${a.purchaseListId}/items/${a.purchaseListItemId}`,
  },
  "DELETE /purchase-lists/:own/items/:other's itemId": {
    method: "delete",
    path: (a, b) => `/purchase-lists/${b.purchaseListId}/items/${a.purchaseListItemId}`,
  },
  "POST /purchase-lists/:id/plan": {
    method: "post",
    path: (a) => `/purchase-lists/${a.purchaseListId}/plan`,
    body: () => ({ plannedDate: "2026-12-01" }),
  },
  "PATCH /budget-groups/:id": {
    method: "patch",
    path: (a) => `/budget-groups/${a.budgetGroupId}`,
    body: () => ({ name: "Hijacked" }),
  },
  "DELETE /budget-groups/:id": {
    method: "delete",
    path: (a) => `/budget-groups/${a.budgetGroupId}`,
  },
  "PATCH /budget-groups/:id/categories": {
    method: "patch",
    path: (a) => `/budget-groups/${a.budgetGroupId}/categories`,
    body: () => ({ categoryIds: [] }),
  },
  "PATCH /budget-groups/:id/investments": {
    method: "patch",
    path: (a) => `/budget-groups/${a.budgetGroupId}/investments`,
    body: () => ({ investmentIds: [] }),
  },
  "PATCH /budget-groups/:id/funds": {
    method: "patch",
    path: (a) => `/budget-groups/${a.budgetGroupId}/funds`,
    body: () => ({ fundIds: [] }),
  },
  "PATCH /budget-groups/:id/monthly-target": {
    method: "patch",
    path: (a) => `/budget-groups/${a.budgetGroupId}/monthly-target`,
    body: () => ({ month: "2026-11", amount: 1 }),
  },
  "DELETE /budget-groups/:id/monthly-target": {
    method: "delete",
    path: (a) => `/budget-groups/${a.budgetGroupId}/monthly-target?month=2026-11`,
  },
  "PATCH /chat/memories/:id": {
    method: "patch",
    path: (a) => `/chat/memories/${a.memoryId}`,
    body: () => ({ content: "Hijacked" }),
  },
  "DELETE /chat/memories/:id": { method: "delete", path: (a) => `/chat/memories/${a.memoryId}` },
  "GET /chat/threads/:id": { method: "get", path: (a) => `/chat/threads/${a.threadId}` },
  "PATCH /chat/threads/:id": {
    method: "patch",
    path: (a) => `/chat/threads/${a.threadId}`,
    body: () => ({ title: "Hijacked" }),
  },
  "DELETE /chat/threads/:id": { method: "delete", path: (a) => `/chat/threads/${a.threadId}` },
  "POST /chat/actions/:id/confirm": {
    method: "post",
    path: (a) => `/chat/actions/${a.actionId}/confirm`,
  },
  "POST /chat/actions/:id/reject": {
    method: "post",
    path: (a) => `/chat/actions/${a.actionId}/reject`,
  },
};

/** Routes where the caller's own row carries a reference to one of the owner's rows. */
const bodyCases: Record<string, Case> = {
  "POST /transactions with the other's categoryId": {
    method: "post",
    path: () => "/transactions",
    body: (a) => ({
      categoryId: a.categoryId,
      title: "x",
      amount: 1,
      date: "2026-11-05",
      type: "EXPENSE",
      status: "PLANNED",
    }),
  },
  "POST /transactions with the other's creditCardId": {
    method: "post",
    path: () => "/transactions",
    body: (a, b) => ({
      categoryId: b.categoryId,
      creditCardId: a.creditCardId,
      title: "x",
      amount: 1,
      date: "2026-11-05",
      type: "EXPENSE",
      status: "PLANNED",
    }),
  },
  "POST /transactions with the other's fundId": {
    method: "post",
    path: () => "/transactions",
    body: (a, b) => ({
      categoryId: b.categoryId,
      fundId: a.fundId,
      title: "x",
      amount: 1,
      date: "2026-11-05",
      type: "EXPENSE",
      status: "PLANNED",
    }),
  },
  "PATCH /transactions/:own with the other's categoryId": {
    method: "patch",
    path: (_a, b) => `/transactions/${b.transactionId}`,
    body: (a) => ({ categoryId: a.categoryId }),
  },
  "PATCH /transactions/status with the other's transaction": {
    method: "patch",
    path: () => "/transactions/status",
    body: (a) => ({ items: [{ id: a.transactionId, status: "PAID" }] }),
  },
  "POST /installment-purchases with the other's categoryId": {
    method: "post",
    path: () => "/installment-purchases",
    body: (a) => ({
      categoryId: a.categoryId,
      title: "x",
      totalAmount: 10,
      numInstallments: 2,
      firstInstallmentDate: "2026-11-10",
    }),
  },
  "POST /installment-purchases with the other's creditCardId": {
    method: "post",
    path: () => "/installment-purchases",
    body: (a, b) => ({
      categoryId: b.categoryId,
      creditCardId: a.creditCardId,
      title: "x",
      totalAmount: 10,
      numInstallments: 2,
      firstInstallmentDate: "2026-11-10",
    }),
  },
  "POST /funds with the other's categoryId": {
    method: "post",
    path: () => "/funds",
    body: (a) => ({ name: "x", amount: 1, date: "2026-11-01", categoryId: a.categoryId }),
  },
  "POST /purchase-wishlist with the other's fundId": {
    method: "post",
    path: () => "/purchase-wishlist",
    body: (a) => ({ title: "x", price: 1, plannedDate: "2026-12-01", fundId: a.fundId }),
  },
  "PATCH /purchase-wishlist/reorder with the other's item": {
    method: "patch",
    path: () => "/purchase-wishlist/reorder",
    body: (a, b) => ({ orderedIds: [a.wishlistItemId, b.wishlistItemId] }),
  },
  "POST /purchase-wishlist/:own/schedule with the other's transactionId": {
    method: "post",
    path: (_a, b) => `/purchase-wishlist/${b.wishlistItemId}/schedule`,
    body: (a) => ({ transactionId: a.transactionId }),
  },
  "POST /purchase-wishlist/:own/schedule with the other's categoryId": {
    method: "post",
    path: (_a, b) => `/purchase-wishlist/${b.wishlistItemId}/schedule`,
    body: (a) => ({ categoryId: a.categoryId }),
  },
  "PATCH /purchase-lists/:own/items/reorder with the other's item": {
    method: "patch",
    path: (_a, b) => `/purchase-lists/${b.purchaseListId}/items/reorder`,
    body: (a, b) => ({ orderedIds: [b.purchaseListItemId, a.purchaseListItemId] }),
  },
  "DELETE /categories/:own moving its transactions to the other's category": {
    method: "delete",
    path: (a, b) => `/categories/${b.categoryId}?moveTo=${a.categoryId}`,
  },
  "PATCH /budget-groups/:own/categories with the other's category": {
    method: "patch",
    path: (_a, b) => `/budget-groups/${b.budgetGroupId}/categories`,
    body: (a) => ({ categoryIds: [a.categoryId] }),
  },
  "PATCH /budget-groups/:own/investments with the other's investment": {
    method: "patch",
    path: (_a, b) => `/budget-groups/${b.budgetGroupId}/investments`,
    body: (a) => ({ investmentIds: [a.investmentId] }),
  },
  "PATCH /budget-groups/:own/funds with the other's fund": {
    method: "patch",
    path: (_a, b) => `/budget-groups/${b.budgetGroupId}/funds`,
    body: (a) => ({ fundIds: [a.fundId] }),
  },
};

describe("another user's id", () => {
  const before: { owner?: Awaited<ReturnType<typeof snapshotOf>> } = {};

  beforeAll(async () => {
    before.owner = await snapshotOf(owner);
  });

  describe.each(Object.entries(pathCases))("%s", (_name, c) => {
    it("answers 404", async () => {
      const res = await as(intruder)[c.method](c.path(a, b), c.body?.(a, b) ?? {});
      // The body is in the comparison so a failure shows what came back instead.
      expect({ status: res.status, body: res.body }).toMatchObject({ status: 404 });
    });
  });

  describe.each(Object.entries(bodyCases))("%s", (_name, c) => {
    it("answers 404", async () => {
      const res = await as(intruder)[c.method](c.path(a, b), c.body?.(a, b) ?? {});
      // The body is in the comparison so a failure shows what came back instead.
      expect({ status: res.status, body: res.body }).toMatchObject({ status: 404 });
    });
  });

  it("lists none of the owner's proposals for the owner's thread", async () => {
    const res = await as(intruder).get(`/chat/actions?threadId=${a.threadId}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("leaves every row the owner has exactly as it was", async () => {
    expect(await snapshotOf(owner)).toEqual(before.owner);
  });
});
