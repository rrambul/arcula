import { Module } from "@nestjs/common";
import { AiModule } from "../../infrastructure/ai/ai.module";
import { UnitOfWorkModule } from "../../infrastructure/unit-of-work/unit-of-work.module";
import { SummaryModule } from "../summary/summary.module";
import { TransactionsModule } from "../transactions/transactions.module";
import { CategoriesModule } from "../categories/categories.module";
import { FundsModule } from "../funds/funds.module";
import { PurchaseWishlistModule } from "../purchase-wishlist/purchase-wishlist.module";
import { CHAT_THREAD_REPOSITORY } from "./domain/repositories/chat-thread.repository.interface";
import { ASSISTANT_MEMORY_REPOSITORY } from "./domain/repositories/assistant-memory.repository.interface";
import { PROPOSED_ACTION_REPOSITORY } from "./domain/repositories/proposed-action.repository.interface";
import { CHAT_READ_DAO } from "./application/daos/chat-read.dao.interface";
import { PROPOSAL_LOOKUP_DAO } from "./application/daos/proposal-lookup.dao.interface";
import { PrismaChatThreadRepository } from "./infrastructure/repositories/prisma-chat-thread.repository";
import { PrismaAssistantMemoryRepository } from "./infrastructure/repositories/prisma-assistant-memory.repository";
import { PrismaProposedActionRepository } from "./infrastructure/repositories/prisma-proposed-action.repository";
import { PrismaChatReadDao } from "./infrastructure/daos/prisma-chat-read.dao";
import { PrismaProposalLookupDao } from "./infrastructure/daos/prisma-proposal-lookup.dao";
import { ChatController } from "./presentation/controllers/chat.controller";
import { ChatThreadsController } from "./presentation/controllers/chat-threads.controller";
import { AssistantMemoriesController } from "./presentation/controllers/assistant-memories.controller";
import { ChatActionsController } from "./presentation/controllers/chat-actions.controller";
import { ProposalService } from "./application/proposals/proposal.service";
import { ACTION_DEPS, type ActionDeps } from "./application/proposals/proposal-types";
import type { IProposalLookupDao } from "./application/daos/proposal-lookup.dao.interface";
import type { IAssistantMemoryRepository } from "./domain/repositories/assistant-memory.repository.interface";
import { CreateTransactionUseCase } from "../transactions/application/commands/create-transaction.use-case";
import { UpdateTransactionUseCase } from "../transactions/application/commands/update-transaction.use-case";
import { DeleteTransactionUseCase } from "../transactions/application/commands/delete-transaction.use-case";
import { CreateCategoryUseCase } from "../categories/application/commands/create-category.use-case";
import { CreateFundUseCase } from "../funds/application/commands/create-fund.use-case";
import { CreatePurchaseWishlistItemUseCase } from "../purchase-wishlist/application/commands/create-purchase-wishlist-item.use-case";
import { AnswerChatUseCase } from "./application/commands/answer-chat.use-case";
import { ExtractAssistantMemoriesUseCase } from "./application/commands/extract-assistant-memories.use-case";
import { RenameChatThreadUseCase } from "./application/commands/rename-chat-thread.use-case";
import { DeleteChatThreadUseCase } from "./application/commands/delete-chat-thread.use-case";
import { CreateAssistantMemoryUseCase } from "./application/commands/create-assistant-memory.use-case";
import { UpdateAssistantMemoryUseCase } from "./application/commands/update-assistant-memory.use-case";
import { DeleteAssistantMemoryUseCase } from "./application/commands/delete-assistant-memory.use-case";
import { ListChatThreadsUseCase } from "./application/queries/list-chat-threads.use-case";
import { GetChatThreadUseCase } from "./application/queries/get-chat-thread.use-case";
import { ListAssistantMemoriesUseCase } from "./application/queries/list-assistant-memories.use-case";

@Module({
  imports: [
    UnitOfWorkModule,
    AiModule,
    SummaryModule,
    // The confirmed-action executor reuses these modules' write use cases
    // rather than touching their tables directly.
    TransactionsModule,
    CategoriesModule,
    FundsModule,
    PurchaseWishlistModule,
  ],
  controllers: [
    ChatController,
    ChatThreadsController,
    AssistantMemoriesController,
    ChatActionsController,
  ],
  providers: [
    { provide: CHAT_THREAD_REPOSITORY, useClass: PrismaChatThreadRepository },
    { provide: PROPOSED_ACTION_REPOSITORY, useClass: PrismaProposedActionRepository },
    { provide: ASSISTANT_MEMORY_REPOSITORY, useClass: PrismaAssistantMemoryRepository },
    { provide: CHAT_READ_DAO, useClass: PrismaChatReadDao },
    { provide: PROPOSAL_LOOKUP_DAO, useClass: PrismaProposalLookupDao },
    {
      // The one bundle every proposed action resolves, renders and executes
      // with: the other modules' write use cases plus the chat module's own
      // lookups and memories. ProposalService takes it whole.
      provide: ACTION_DEPS,
      inject: [
        PROPOSAL_LOOKUP_DAO,
        CreateTransactionUseCase,
        UpdateTransactionUseCase,
        DeleteTransactionUseCase,
        CreateCategoryUseCase,
        CreateFundUseCase,
        CreatePurchaseWishlistItemUseCase,
        ASSISTANT_MEMORY_REPOSITORY,
      ],
      useFactory: (
        lookups: IProposalLookupDao,
        createTransaction: CreateTransactionUseCase,
        updateTransaction: UpdateTransactionUseCase,
        deleteTransaction: DeleteTransactionUseCase,
        createCategory: CreateCategoryUseCase,
        createFund: CreateFundUseCase,
        createWishlistItem: CreatePurchaseWishlistItemUseCase,
        memories: IAssistantMemoryRepository,
      ): ActionDeps => ({
        lookups,
        createTransaction,
        updateTransaction,
        deleteTransaction,
        createCategory,
        createFund,
        createWishlistItem,
        memories,
      }),
    },
    AnswerChatUseCase,
    ProposalService,
    ExtractAssistantMemoriesUseCase,
    RenameChatThreadUseCase,
    DeleteChatThreadUseCase,
    CreateAssistantMemoryUseCase,
    UpdateAssistantMemoryUseCase,
    DeleteAssistantMemoryUseCase,
    ListChatThreadsUseCase,
    GetChatThreadUseCase,
    ListAssistantMemoriesUseCase,
  ],
})
export class ChatModule {}
