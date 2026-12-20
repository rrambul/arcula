import { Module } from "@nestjs/common";
import { PURCHASE_WISHLIST_REPOSITORY } from "./domain/repositories/purchase-wishlist.repository.interface";
import { PrismaPurchaseWishlistRepository } from "./infrastructure/repositories/prisma-purchase-wishlist.repository";
import { ListPurchaseWishlistUseCase } from "./application/queries/list-purchase-wishlist.use-case";
import { CreatePurchaseWishlistItemUseCase } from "./application/commands/create-purchase-wishlist-item.use-case";
import { UpdatePurchaseWishlistItemUseCase } from "./application/commands/update-purchase-wishlist-item.use-case";
import { DeletePurchaseWishlistItemUseCase } from "./application/commands/delete-purchase-wishlist-item.use-case";
import { ReorderPurchaseWishlistUseCase } from "./application/commands/reorder-purchase-wishlist.use-case";
import { ScheduleWishlistItemUseCase } from "./application/commands/schedule-wishlist-item.use-case";
import { PurchaseWishlistController } from "./presentation/purchase-wishlist.controller";
import { TransactionsModule } from "../transactions/transactions.module";
import { OwnershipModule } from "../../infrastructure/ownership/ownership.module";
import { UnitOfWorkModule } from "../../infrastructure/unit-of-work/unit-of-work.module";

@Module({
  controllers: [PurchaseWishlistController],
  imports: [TransactionsModule, OwnershipModule, UnitOfWorkModule],
  providers: [
    {
      provide: PURCHASE_WISHLIST_REPOSITORY,
      useClass: PrismaPurchaseWishlistRepository,
    },
    ListPurchaseWishlistUseCase,
    CreatePurchaseWishlistItemUseCase,
    UpdatePurchaseWishlistItemUseCase,
    DeletePurchaseWishlistItemUseCase,
    ReorderPurchaseWishlistUseCase,
    ScheduleWishlistItemUseCase,
  ],
  exports: [CreatePurchaseWishlistItemUseCase, PURCHASE_WISHLIST_REPOSITORY],
})
export class PurchaseWishlistModule {}
