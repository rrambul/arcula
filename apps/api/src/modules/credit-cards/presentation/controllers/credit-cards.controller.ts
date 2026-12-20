import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  ParseUUIDPipe,
} from "@nestjs/common";
import { CurrentUserId } from "../../../../infrastructure/auth/current-user.decorator";
import { ZodValidationPipe } from "../../../../infrastructure/pipes/zod-validation.pipe";
import {
  createCreditCardSchema,
  updateCreditCardSchema,
  creditCardStatementsQuerySchema,
  type CreateCreditCardInput,
  type UpdateCreditCardInput,
  type CreditCardStatementsQuery,
} from "@arcula/shared-validators";
import { ListCreditCardsUseCase } from "../../application/queries/list-credit-cards.use-case";
import { GetCreditCardStatementsUseCase } from "../../application/queries/get-credit-card-statements.use-case";
import { CreateCreditCardUseCase } from "../../application/commands/create-credit-card.use-case";
import { UpdateCreditCardUseCase } from "../../application/commands/update-credit-card.use-case";
import { DeleteCreditCardUseCase } from "../../application/commands/delete-credit-card.use-case";

@Controller("credit-cards")
export class CreditCardsController {
  constructor(
    private readonly listCreditCards: ListCreditCardsUseCase,
    private readonly createCreditCard: CreateCreditCardUseCase,
    private readonly updateCreditCard: UpdateCreditCardUseCase,
    private readonly deleteCreditCard: DeleteCreditCardUseCase,
    private readonly getStatements: GetCreditCardStatementsUseCase,
  ) {}

  @Get()
  findAll(@CurrentUserId() userId: string) {
    return this.listCreditCards.execute(userId);
  }

  /** Each card's statement closing in `month`, and its used limit. */
  @Get("statements")
  statements(
    @CurrentUserId() userId: string,
    @Query(new ZodValidationPipe(creditCardStatementsQuerySchema)) query: CreditCardStatementsQuery,
  ) {
    return this.getStatements.execute(userId, query.month);
  }

  @Post()
  create(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(createCreditCardSchema)) body: CreateCreditCardInput,
  ) {
    return this.createCreditCard.execute(userId, body);
  }

  @Patch(":id")
  update(
    @CurrentUserId() userId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateCreditCardSchema)) body: UpdateCreditCardInput,
  ) {
    return this.updateCreditCard.execute(id, userId, body);
  }

  @Delete(":id")
  remove(@CurrentUserId() userId: string, @Param("id", ParseUUIDPipe) id: string) {
    return this.deleteCreditCard.execute(id, userId);
  }
}
