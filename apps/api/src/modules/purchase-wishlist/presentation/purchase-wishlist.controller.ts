import { Body, Controller, Delete, Get, Param, Patch, Post, ParseUUIDPipe } from "@nestjs/common";
import { CurrentUserId } from "../../../infrastructure/auth/current-user.decorator";
import { ZodValidationPipe } from "../../../infrastructure/pipes/zod-validation.pipe";
import {
  createPurchaseWishlistItemSchema,
  reorderPurchaseWishlistSchema,
  updatePurchaseWishlistItemSchema,
  scheduleWishlistItemSchema,
  type CreatePurchaseWishlistItemInput,
  type ReorderPurchaseWishlistInput,
  type UpdatePurchaseWishlistItemInput,
  type ScheduleWishlistItemInput,
} from "@arcula/shared-validators";
import { ListPurchaseWishlistUseCase } from "../application/queries/list-purchase-wishlist.use-case";
import { CreatePurchaseWishlistItemUseCase } from "../application/commands/create-purchase-wishlist-item.use-case";
import { UpdatePurchaseWishlistItemUseCase } from "../application/commands/update-purchase-wishlist-item.use-case";
import { DeletePurchaseWishlistItemUseCase } from "../application/commands/delete-purchase-wishlist-item.use-case";
import { ReorderPurchaseWishlistUseCase } from "../application/commands/reorder-purchase-wishlist.use-case";
import { ScheduleWishlistItemUseCase } from "../application/commands/schedule-wishlist-item.use-case";

@Controller("purchase-wishlist")
export class PurchaseWishlistController {
  constructor(
    private readonly listUseCase: ListPurchaseWishlistUseCase,
    private readonly createUseCase: CreatePurchaseWishlistItemUseCase,
    private readonly updateUseCase: UpdatePurchaseWishlistItemUseCase,
    private readonly deleteUseCase: DeletePurchaseWishlistItemUseCase,
    private readonly reorderUseCase: ReorderPurchaseWishlistUseCase,
    private readonly scheduleUseCase: ScheduleWishlistItemUseCase,
  ) {}

  @Get()
  async list(@CurrentUserId() userId: string) {
    return this.listUseCase.execute(userId);
  }

  @Post()
  async create(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(createPurchaseWishlistItemSchema))
    body: CreatePurchaseWishlistItemInput,
  ) {
    return this.createUseCase.execute(userId, body);
  }

  @Patch("reorder")
  async reorder(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(reorderPurchaseWishlistSchema)) body: ReorderPurchaseWishlistInput,
  ) {
    await this.reorderUseCase.execute(userId, body.orderedIds);
    return { success: true };
  }

  @Patch(":id")
  async update(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(updatePurchaseWishlistItemSchema))
    body: UpdatePurchaseWishlistItemInput,
  ) {
    return this.updateUseCase.execute(id, userId, body);
  }

  @Post(":id/schedule")
  async schedule(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(scheduleWishlistItemSchema)) body: ScheduleWishlistItemInput,
  ) {
    return this.scheduleUseCase.execute(id, userId, body);
  }

  @Delete(":id")
  async delete(@Param("id", ParseUUIDPipe) id: string, @CurrentUserId() userId: string) {
    await this.deleteUseCase.execute(id, userId);
    return { success: true };
  }
}
