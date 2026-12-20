import { Module } from "@nestjs/common";
import { PURCHASE_LIST_REPOSITORY } from "./domain/repositories/purchase-list.repository.interface";
import { PrismaPurchaseListRepository } from "./infrastructure/repositories/prisma-purchase-list.repository";
import { PurchaseListSync } from "./application/purchase-list-sync";
import { ListPurchaseListsUseCase } from "./application/queries/list-purchase-lists.use-case";
import { GetPurchaseListUseCase } from "./application/queries/get-purchase-list.use-case";
import { CreatePurchaseListUseCase } from "./application/commands/create-purchase-list.use-case";
import { UpdatePurchaseListUseCase } from "./application/commands/update-purchase-list.use-case";
import { DeletePurchaseListUseCase } from "./application/commands/delete-purchase-list.use-case";
import { CreatePurchaseListItemUseCase } from "./application/commands/create-purchase-list-item.use-case";
import { UpdatePurchaseListItemUseCase } from "./application/commands/update-purchase-list-item.use-case";
import { DeletePurchaseListItemUseCase } from "./application/commands/delete-purchase-list-item.use-case";
import { ReorderPurchaseListItemsUseCase } from "./application/commands/reorder-purchase-list-items.use-case";
import { SetPurchaseListItemsBoughtUseCase } from "./application/commands/set-purchase-list-items-bought.use-case";
import { PlanPurchaseListUseCase } from "./application/commands/plan-purchase-list.use-case";
import { PurchaseListsController } from "./presentation/controllers/purchase-lists.controller";
import { PurchaseWishlistModule } from "../purchase-wishlist/purchase-wishlist.module";
import { UnitOfWorkModule } from "../../infrastructure/unit-of-work/unit-of-work.module";

@Module({
  controllers: [PurchaseListsController],
  // The wishlist entry a list is planned as is written through the wishlist's repository.
  imports: [PurchaseWishlistModule, UnitOfWorkModule],
  providers: [
    { provide: PURCHASE_LIST_REPOSITORY, useClass: PrismaPurchaseListRepository },
    PurchaseListSync,
    ListPurchaseListsUseCase,
    GetPurchaseListUseCase,
    CreatePurchaseListUseCase,
    UpdatePurchaseListUseCase,
    DeletePurchaseListUseCase,
    CreatePurchaseListItemUseCase,
    UpdatePurchaseListItemUseCase,
    DeletePurchaseListItemUseCase,
    ReorderPurchaseListItemsUseCase,
    SetPurchaseListItemsBoughtUseCase,
    PlanPurchaseListUseCase,
  ],
})
export class PurchaseListsModule {}
