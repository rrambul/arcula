import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from "@nestjs/common";
import {
  createPurchaseListItemSchema,
  createPurchaseListSchema,
  planPurchaseListSchema,
  reorderPurchaseListItemsSchema,
  setPurchaseListItemsBoughtSchema,
  updatePurchaseListItemSchema,
  updatePurchaseListSchema,
  type CreatePurchaseListInput,
  type CreatePurchaseListItemInput,
  type PlanPurchaseListInput,
  type ReorderPurchaseListItemsInput,
  type SetPurchaseListItemsBoughtInput,
  type UpdatePurchaseListInput,
  type UpdatePurchaseListItemInput,
} from "@arcula/shared-validators";
import { CurrentUserId } from "../../../../infrastructure/auth/current-user.decorator";
import { ZodValidationPipe } from "../../../../infrastructure/pipes/zod-validation.pipe";
import { ListPurchaseListsUseCase } from "../../application/queries/list-purchase-lists.use-case";
import { GetPurchaseListUseCase } from "../../application/queries/get-purchase-list.use-case";
import { CreatePurchaseListUseCase } from "../../application/commands/create-purchase-list.use-case";
import { UpdatePurchaseListUseCase } from "../../application/commands/update-purchase-list.use-case";
import { DeletePurchaseListUseCase } from "../../application/commands/delete-purchase-list.use-case";
import { CreatePurchaseListItemUseCase } from "../../application/commands/create-purchase-list-item.use-case";
import { UpdatePurchaseListItemUseCase } from "../../application/commands/update-purchase-list-item.use-case";
import { DeletePurchaseListItemUseCase } from "../../application/commands/delete-purchase-list-item.use-case";
import { ReorderPurchaseListItemsUseCase } from "../../application/commands/reorder-purchase-list-items.use-case";
import { SetPurchaseListItemsBoughtUseCase } from "../../application/commands/set-purchase-list-items-bought.use-case";
import { PlanPurchaseListUseCase } from "../../application/commands/plan-purchase-list.use-case";

@Controller("purchase-lists")
export class PurchaseListsController {
  constructor(
    private readonly listUseCase: ListPurchaseListsUseCase,
    private readonly getUseCase: GetPurchaseListUseCase,
    private readonly createUseCase: CreatePurchaseListUseCase,
    private readonly updateUseCase: UpdatePurchaseListUseCase,
    private readonly deleteUseCase: DeletePurchaseListUseCase,
    private readonly createItemUseCase: CreatePurchaseListItemUseCase,
    private readonly updateItemUseCase: UpdatePurchaseListItemUseCase,
    private readonly deleteItemUseCase: DeletePurchaseListItemUseCase,
    private readonly reorderItemsUseCase: ReorderPurchaseListItemsUseCase,
    private readonly setItemsBoughtUseCase: SetPurchaseListItemsBoughtUseCase,
    private readonly planUseCase: PlanPurchaseListUseCase,
  ) {}

  @Get()
  async list(@CurrentUserId() userId: string) {
    return this.listUseCase.execute(userId);
  }

  @Get(":id")
  async get(@Param("id", ParseUUIDPipe) id: string, @CurrentUserId() userId: string) {
    return this.getUseCase.execute(id, userId);
  }

  @Post()
  async create(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(createPurchaseListSchema)) body: CreatePurchaseListInput,
  ) {
    return this.createUseCase.execute(userId, body);
  }

  @Patch(":id")
  async update(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(updatePurchaseListSchema)) body: UpdatePurchaseListInput,
  ) {
    return this.updateUseCase.execute(id, userId, body);
  }

  @Delete(":id")
  async delete(@Param("id", ParseUUIDPipe) id: string, @CurrentUserId() userId: string) {
    await this.deleteUseCase.execute(id, userId);
    return { success: true };
  }

  @Post(":id/items")
  async createItem(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(createPurchaseListItemSchema)) body: CreatePurchaseListItemInput,
  ) {
    return this.createItemUseCase.execute(id, userId, body);
  }

  // Declared before ":id/items/:itemId" so "reorder" is never read as an item id.
  @Patch(":id/items/reorder")
  async reorderItems(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(reorderPurchaseListItemsSchema))
    body: ReorderPurchaseListItemsInput,
  ) {
    return this.reorderItemsUseCase.execute(id, userId, body.orderedIds);
  }

  // Also before ":id/items/:itemId", for the same reason as "reorder".
  @Patch(":id/items/bought")
  async setItemsBought(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(setPurchaseListItemsBoughtSchema))
    body: SetPurchaseListItemsBoughtInput,
  ) {
    return this.setItemsBoughtUseCase.execute(id, userId, body.bought);
  }

  @Patch(":id/items/:itemId")
  async updateItem(
    @Param("id", ParseUUIDPipe) id: string,
    @Param("itemId", ParseUUIDPipe) itemId: string,
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(updatePurchaseListItemSchema)) body: UpdatePurchaseListItemInput,
  ) {
    return this.updateItemUseCase.execute(id, itemId, userId, body);
  }

  @Delete(":id/items/:itemId")
  async deleteItem(
    @Param("id", ParseUUIDPipe) id: string,
    @Param("itemId", ParseUUIDPipe) itemId: string,
    @CurrentUserId() userId: string,
  ) {
    return this.deleteItemUseCase.execute(id, itemId, userId);
  }

  @Post(":id/plan")
  async plan(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(planPurchaseListSchema)) body: PlanPurchaseListInput,
  ) {
    return this.planUseCase.execute(id, userId, body);
  }
}
