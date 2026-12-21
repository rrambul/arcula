import { NotFoundException } from "@nestjs/common";
import { DeleteBudgetGroupUseCase } from "./budget-groups/application/commands/delete-budget-group.use-case";
import { UpdateBudgetGroupUseCase } from "./budget-groups/application/commands/update-budget-group.use-case";
import { BudgetGroupEntity } from "./budget-groups/domain/entities/budget-group.entity";
import { DeleteCategoryUseCase } from "./categories/application/commands/delete-category.use-case";
import { UpdateCategoryUseCase } from "./categories/application/commands/update-category.use-case";
import { CategoryEntity } from "./categories/domain/entities/category.entity";
import { DeleteAssistantMemoryUseCase } from "./chat/application/commands/delete-assistant-memory.use-case";
import { DeleteChatThreadUseCase } from "./chat/application/commands/delete-chat-thread.use-case";
import { RenameChatThreadUseCase } from "./chat/application/commands/rename-chat-thread.use-case";
import { UpdateAssistantMemoryUseCase } from "./chat/application/commands/update-assistant-memory.use-case";
import { DeleteCreditCardUseCase } from "./credit-cards/application/commands/delete-credit-card.use-case";
import { UpdateCreditCardUseCase } from "./credit-cards/application/commands/update-credit-card.use-case";
import { AddContributionUseCase } from "./funds/application/commands/add-contribution.use-case";
import { DeleteFundUseCase } from "./funds/application/commands/delete-fund.use-case";
import { UpdateFundUseCase } from "./funds/application/commands/update-fund.use-case";
import { FundEntity } from "./funds/domain/entities/fund.entity";
import { BulkDeleteInstallmentTransactionsUseCase } from "./installments/application/commands/bulk-delete-installment-transactions.use-case";
import { UpdateDriveSettingsUseCase } from "./google-drive/application/commands/update-drive-settings.use-case";
import { DeleteInstallmentPurchaseUseCase } from "./installments/application/commands/delete-installment-purchase.use-case";
import { RescheduleInstallmentPurchaseUseCase } from "./installments/application/commands/reschedule-installment-purchase.use-case";
import { UpdateInstallmentPurchaseUseCase } from "./installments/application/commands/update-installment-purchase.use-case";
import { InstallmentPurchaseEntity } from "./installments/domain/entities/installment-purchase.entity";
import { DeleteInvestmentUseCase } from "./investments/application/commands/delete-investment.use-case";
import { DeleteMovementUseCase } from "./investments/application/commands/delete-movement.use-case";
import { UpdateInvestmentUseCase } from "./investments/application/commands/update-investment.use-case";
import { UpdateMovementUseCase } from "./investments/application/commands/update-movement.use-case";
import { InvestmentEntity } from "./investments/domain/entities/investment.entity";
import { UpdateProfileUseCase } from "./profile/application/commands/update-profile.use-case";
import { DeletePurchaseListItemUseCase } from "./purchase-lists/application/commands/delete-purchase-list-item.use-case";
import { DeletePurchaseListUseCase } from "./purchase-lists/application/commands/delete-purchase-list.use-case";
import { UpdatePurchaseListItemUseCase } from "./purchase-lists/application/commands/update-purchase-list-item.use-case";
import { UpdatePurchaseListUseCase } from "./purchase-lists/application/commands/update-purchase-list.use-case";
import { PurchaseListEntity } from "./purchase-lists/domain/entities/purchase-list.entity";
import { PurchaseListItemEntity } from "./purchase-lists/domain/entities/purchase-list-item.entity";
import { DeletePurchaseWishlistItemUseCase } from "./purchase-wishlist/application/commands/delete-purchase-wishlist-item.use-case";
import { ScheduleWishlistItemUseCase } from "./purchase-wishlist/application/commands/schedule-wishlist-item.use-case";
import { UpdatePurchaseWishlistItemUseCase } from "./purchase-wishlist/application/commands/update-purchase-wishlist-item.use-case";
import { PurchaseWishlistItemEntity } from "./purchase-wishlist/domain/entities/purchase-wishlist-item.entity";
import { DeleteTransactionUseCase } from "./transactions/application/commands/delete-transaction.use-case";
import { UpdateTransactionUseCase } from "./transactions/application/commands/update-transaction.use-case";
import { TransactionEntity } from "./transactions/domain/entities/transaction.entity";

/**
 * ADR 0008: a repository write addressed to one row reports a row that is not
 * there (null, or false for a delete) and the use case answers 404. The row
 * can go between the use case's read and its write (another tab deleted it),
 * which used to surface as Prisma's P2025, a 500.
 */

/** Any method a test does not set resolves undefined. */
function fake(methods: Record<string, unknown> = {}): any {
  return new Proxy(methods, {
    get: (target, key: string) => (target[key] ??= jest.fn().mockResolvedValue(undefined)),
  });
}

const uow = () => fake({ run: jest.fn((work: () => Promise<unknown>) => work()) });
const ownedRefs = () => fake();
const now = new Date("2026-06-01");
const userId = "user-1";
const gone = () => jest.fn().mockResolvedValue(null);
const notDeleted = () => jest.fn().mockResolvedValue(false);

const budgetGroup = () =>
  new BudgetGroupEntity({
    id: "bg-1",
    userId,
    name: "Fixed",
    icon: null,
    color: null,
    monthlyTarget: 100,
    incomePct: null,
    stretchTarget: null,
    sourceType: "CATEGORIES",
    position: 0,
    createdAt: now,
    updatedAt: now,
  });
const category = () =>
  new CategoryEntity({
    id: "cat-1",
    userId,
    budgetGroupId: null,
    name: "Food",
    type: "EXPENSE" as any,
    icon: null,
    color: null,
    createdAt: now,
    updatedAt: now,
  });
const fund = () =>
  new FundEntity({
    id: "fund-1",
    userId,
    parentId: null,
    name: "Trip",
    description: null,
    amount: 0,
    categoryId: null,
    date: now,
    isPlanned: false,
    createdAt: now,
    updatedAt: now,
  });
const purchase = () =>
  new InstallmentPurchaseEntity({
    id: "inst-1",
    userId,
    creditCardId: null,
    fundId: null,
    title: "Sofa",
    description: null,
    totalAmount: 300,
    numInstallments: 3,
    firstInstallmentDate: now,
    isPlanned: false,
    createdAt: now,
    updatedAt: now,
  });
const parcela = (id: string, installmentNumber: number) => ({
  id,
  installmentNumber,
  amount: 100,
  date: now,
  status: "PLANNED",
  title: `Sofa (${installmentNumber}/3)`,
  categoryId: "cat-1",
  creditCardId: null,
  fundId: null,
  description: null,
});
const investment = () =>
  new InvestmentEntity({
    id: "inv-1",
    userId,
    parentId: null,
    name: "CDB",
    type: "CDB" as any,
    amount: 100,
    date: now,
    isPlanned: false,
    notes: null,
    createdAt: now,
    updatedAt: now,
  });
const list = () =>
  new PurchaseListEntity({
    id: "list-1",
    userId,
    name: "Party",
    notes: null,
    items: [
      new PurchaseListItemEntity({
        id: "item-1",
        userId,
        listId: "list-1",
        name: "Cups",
        unitPrice: 1,
        quantity: 1,
        bought: false,
        store: null,
        link: null,
        notes: null,
        position: 0,
        createdAt: now,
        updatedAt: now,
      }),
    ],
    wishlistItemId: null,
    plannedDate: null,
    createdAt: now,
    updatedAt: now,
  });
const wishlistItem = () =>
  new PurchaseWishlistItemEntity({
    id: "wish-1",
    userId,
    title: "Monitor",
    description: null,
    price: 100,
    category: "SHORT_TERM",
    tier: "ESSENTIAL",
    paymentMethod: null,
    installments: 1,
    purchased: false,
    purchasedAt: null,
    plannedDate: now,
    position: 0,
    fundId: null,
    transactionId: null,
    purchaseListId: null,
    createdAt: now,
    updatedAt: now,
  });
const transaction = (over: Partial<{ installmentPurchaseId: string | null }> = {}) =>
  new TransactionEntity({
    id: "tx-1",
    userId,
    categoryId: "cat-1",
    creditCardId: null,
    installmentPurchaseId: over.installmentPurchaseId ?? null,
    installmentNumber: null,
    recurringGroupId: null,
    recurrenceFrequency: null,
    tags: [],
    fundId: null,
    investmentId: null,
    investmentMovementId: null,
    fundContributionId: null,
    creditCardName: null,
    installmentIsPlanned: false,
    title: "Lunch",
    description: null,
    amount: 10,
    date: now,
    type: "EXPENSE" as any,
    status: "PLANNED" as any,
    createdAt: now,
    updatedAt: now,
  });

const cases: Array<[string, () => Promise<unknown>, string]> = [
  [
    "update a budget group",
    () =>
      new UpdateBudgetGroupUseCase(
        fake({ findByIdAndUserId: jest.fn().mockResolvedValue(budgetGroup()), update: gone() }),
      ).execute("bg-1", userId, { name: "X" }),
    "Budget group not found",
  ],
  [
    "delete a budget group",
    () =>
      new DeleteBudgetGroupUseCase(
        fake({
          findByIdAndUserId: jest.fn().mockResolvedValue(budgetGroup()),
          delete: notDeleted(),
        }),
      ).execute("bg-1", userId),
    "Budget group not found",
  ],
  [
    "update a category",
    () =>
      new UpdateCategoryUseCase(
        fake({ findByIdAndUserId: jest.fn().mockResolvedValue(category()), update: gone() }),
      ).execute("cat-1", userId, { name: "X" }),
    "Category not found",
  ],
  [
    "delete an unused category",
    () =>
      new DeleteCategoryUseCase(
        fake({ findByIdAndUserId: jest.fn().mockResolvedValue(category()), delete: notDeleted() }),
        fake(),
        fake({ countForCategory: jest.fn().mockResolvedValue(0) }),
        uow(),
      ).execute("cat-1", userId),
    "Category not found",
  ],
  [
    "delete a category, moving its transactions",
    () =>
      new DeleteCategoryUseCase(
        fake({
          findByIdAndUserId: jest
            .fn()
            .mockImplementation((id: string) =>
              Promise.resolve(
                id === "cat-1"
                  ? category()
                  : new CategoryEntity({ ...category().toPlain(), id: "cat-2" }),
              ),
            ),
          delete: notDeleted(),
        }),
        fake(),
        fake(),
        uow(),
      ).execute("cat-1", userId, "cat-2"),
    "Category not found",
  ],
  [
    "rename a chat thread",
    () =>
      new RenameChatThreadUseCase(
        fake({ exists: jest.fn().mockResolvedValue(true), rename: gone() }),
      ).execute("t-1", userId, "Japan"),
    "Conversation not found",
  ],
  [
    "delete a chat thread",
    () =>
      new DeleteChatThreadUseCase(
        fake({ exists: jest.fn().mockResolvedValue(true), delete: notDeleted() }),
        fake(),
      ).execute("t-1", userId),
    "Conversation not found",
  ],
  [
    "update an assistant memory",
    () =>
      new UpdateAssistantMemoryUseCase(
        fake({ findAllByUserId: jest.fn().mockResolvedValue([{ id: "m-1" }]), update: gone() }),
      ).execute("m-1", userId, { content: "x" }),
    "Memory not found",
  ],
  [
    "delete an assistant memory",
    () =>
      new DeleteAssistantMemoryUseCase(
        fake({
          findAllByUserId: jest.fn().mockResolvedValue([{ id: "m-1" }]),
          delete: notDeleted(),
        }),
      ).execute("m-1", userId),
    "Memory not found",
  ],
  [
    "update a credit card",
    () =>
      new UpdateCreditCardUseCase(
        fake({ findByIdAndUserId: jest.fn().mockResolvedValue({}), update: gone() }),
      ).execute("cc-1", userId, { name: "X" }),
    "Credit card not found",
  ],
  [
    "delete a credit card",
    () =>
      new DeleteCreditCardUseCase(
        fake({ findByIdAndUserId: jest.fn().mockResolvedValue({}), delete: notDeleted() }),
      ).execute("cc-1", userId),
    "Credit card not found",
  ],
  [
    "update a goal",
    () =>
      new UpdateFundUseCase(
        fake({ findByIdAndUserId: jest.fn().mockResolvedValue(fund()), update: gone() }),
        ownedRefs(),
      ).execute("fund-1", userId, { name: "X" }),
    "Fund not found",
  ],
  [
    "delete a goal",
    () =>
      new DeleteFundUseCase(
        fake({ findByIdAndUserId: jest.fn().mockResolvedValue(fund()), delete: notDeleted() }),
      ).execute("fund-1", userId),
    "Fund not found",
  ],
  [
    "add a contribution to a goal",
    () =>
      new AddContributionUseCase(
        fake({
          findByIdAndUserId: jest.fn().mockResolvedValue(fund()),
          createContribution: gone(),
        }),
      ).execute("fund-1", userId, { amount: 10, date: now, isPlanned: false }),
    "Fund not found",
  ],
  [
    "delete an installment purchase",
    () =>
      new DeleteInstallmentPurchaseUseCase(
        fake({ findByIdAndUserId: jest.fn().mockResolvedValue(purchase()), delete: notDeleted() }),
        fake(),
        uow(),
      ).execute("inst-1", userId),
    "Installment purchase not found",
  ],
  [
    "remove some parcelas of a purchase",
    () =>
      new BulkDeleteInstallmentTransactionsUseCase(
        fake({ findByIdAndUserId: jest.fn().mockResolvedValue(purchase()), update: gone() }),
        fake({
          count: jest.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(3),
          findByPurchase: jest.fn().mockResolvedValue([parcela("t1", 1), parcela("t2", 2)]),
        }),
        uow(),
      ).execute("inst-1", userId, { select: { ids: ["t3"] } }),
    "Installment purchase not found",
  ],
  [
    "reschedule a purchase",
    () =>
      new RescheduleInstallmentPurchaseUseCase(
        fake({ findByIdAndUserId: jest.fn().mockResolvedValue(purchase()), update: gone() }),
        fake({
          findByPurchase: jest
            .fn()
            .mockResolvedValue([parcela("t1", 1), parcela("t2", 2), parcela("t3", 3)]),
        }),
        uow(),
      ).execute("inst-1", userId, { numInstallments: 3 }),
    "Installment purchase not found",
  ],
  [
    "update a purchase",
    () =>
      new UpdateInstallmentPurchaseUseCase(
        fake({ findByIdAndUserId: jest.fn().mockResolvedValue(purchase()), update: gone() }),
        fake(),
        uow(),
        ownedRefs(),
      ).execute("inst-1", userId, { description: "x" }),
    "Installment purchase not found",
  ],
  [
    "update an investment",
    () =>
      new UpdateInvestmentUseCase(
        fake({ findByIdAndUserId: jest.fn().mockResolvedValue(investment()), update: gone() }),
      ).execute("inv-1", userId, { name: "X" }),
    "Investment not found",
  ],
  [
    "delete an investment",
    () =>
      new DeleteInvestmentUseCase(
        fake({
          findByIdAndUserId: jest.fn().mockResolvedValue(investment()),
          delete: notDeleted(),
        }),
      ).execute("inv-1", userId),
    "Investment not found",
  ],
  [
    "update a movement",
    () =>
      new UpdateMovementUseCase(
        fake({
          findMovementById: jest.fn().mockResolvedValue({ id: "mv-1", investmentId: "inv-1" }),
          updateMovement: gone(),
        }),
      ).execute("inv-1", "mv-1", userId, { amount: 5 }),
    "Movement not found",
  ],
  [
    "delete a movement",
    () =>
      new DeleteMovementUseCase(
        fake({
          findMovementById: jest.fn().mockResolvedValue({ id: "mv-1", investmentId: "inv-1" }),
          deleteMovement: notDeleted(),
        }),
      ).execute("inv-1", "mv-1", userId),
    "Movement not found",
  ],
  [
    "rename a purchase list",
    () =>
      new UpdatePurchaseListUseCase(
        fake({ findByIdAndUserId: jest.fn().mockResolvedValue(list()), update: gone() }),
        uow(),
        fake(),
      ).execute("list-1", userId, { name: "X" }),
    "Purchase list not found",
  ],
  [
    "delete a purchase list",
    () =>
      new DeletePurchaseListUseCase(
        fake({ findByIdAndUserId: jest.fn().mockResolvedValue(list()), delete: notDeleted() }),
      ).execute("list-1", userId),
    "Purchase list not found",
  ],
  [
    "update a purchase list item",
    () =>
      new UpdatePurchaseListItemUseCase(
        fake({ findByIdAndUserId: jest.fn().mockResolvedValue(list()), updateItem: gone() }),
        uow(),
        fake(),
      ).execute("list-1", "item-1", userId, { name: "X" }),
    "Item not found",
  ],
  [
    "delete a purchase list item",
    () =>
      new DeletePurchaseListItemUseCase(
        fake({ findByIdAndUserId: jest.fn().mockResolvedValue(list()), deleteItem: notDeleted() }),
        uow(),
        fake(),
      ).execute("list-1", "item-1", userId),
    "Item not found",
  ],
  [
    "update a wishlist item",
    () =>
      new UpdatePurchaseWishlistItemUseCase(
        fake({ findByIdAndUserId: jest.fn().mockResolvedValue(wishlistItem()), update: gone() }),
        ownedRefs(),
      ).execute("wish-1", userId, { title: "X" }),
    "Item not found",
  ],
  [
    "delete a wishlist item",
    () =>
      new DeletePurchaseWishlistItemUseCase(
        fake({
          findByIdAndUserId: jest.fn().mockResolvedValue(wishlistItem()),
          delete: notDeleted(),
        }),
      ).execute("wish-1", userId),
    "Item not found",
  ],
  [
    "schedule a wishlist item",
    () =>
      new ScheduleWishlistItemUseCase(
        fake({ findByIdAndUserId: jest.fn().mockResolvedValue(wishlistItem()), update: gone() }),
        fake(),
        uow(),
        ownedRefs(),
      ).execute("wish-1", userId, { transactionId: "tx-1" }),
    "Item not found",
  ],
  [
    "update a transaction",
    () =>
      new UpdateTransactionUseCase(
        fake({ findByIdAndUserId: jest.fn().mockResolvedValue(transaction()), update: gone() }),
        fake(),
        fake(),
        uow(),
        ownedRefs(),
      ).execute("tx-1", userId, { title: "X" }),
    "Transaction not found",
  ],
  [
    "re-price a parcela whose purchase is gone",
    () =>
      new UpdateTransactionUseCase(
        fake({
          findByIdAndUserId: jest
            .fn()
            .mockResolvedValue(transaction({ installmentPurchaseId: "inst-1" })),
          update: jest.fn().mockResolvedValue(transaction({ installmentPurchaseId: "inst-1" })),
        }),
        fake({ update: gone() }),
        fake({ sumAmount: jest.fn().mockResolvedValue(10) }),
        uow(),
        ownedRefs(),
      ).execute("tx-1", userId, { amount: 12 }),
    "Installment purchase not found",
  ],
  [
    "delete a transaction",
    () =>
      new DeleteTransactionUseCase(
        fake({
          findByIdAndUserId: jest.fn().mockResolvedValue(transaction()),
          delete: notDeleted(),
        }),
        fake(),
      ).execute("tx-1", userId),
    "Transaction not found",
  ],
  [
    "change the Drive sync settings",
    () =>
      new UpdateDriveSettingsUseCase(
        fake({ findByUserId: jest.fn().mockResolvedValue({ id: "conn-1" }), update: gone() }),
        fake(),
        { isConfigured: () => true } as any,
        { isConfigured: () => true } as any,
      ).execute(userId, { autoSync: true }),
    "Google Drive is not connected",
  ],
  [
    "update the profile",
    () =>
      new UpdateProfileUseCase(
        fake({ findById: jest.fn().mockResolvedValue({ id: userId }), update: gone() }),
      ).execute(userId, { displayName: "Bia" }),
    "Profile not found",
  ],
];

describe("a write that finds its row gone answers 404 (ADR 0008)", () => {
  it.each(cases)("%s", async (_name, run, message) => {
    await expect(run()).rejects.toThrow(new NotFoundException(message));
  });
});
