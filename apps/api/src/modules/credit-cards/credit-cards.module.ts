import { Module } from "@nestjs/common";
import { CREDIT_CARD_REPOSITORY } from "./domain/repositories/credit-card.repository.interface";
import { PrismaCreditCardRepository } from "./infrastructure/repositories/prisma-credit-card.repository";
import { ListCreditCardsUseCase } from "./application/queries/list-credit-cards.use-case";
import { GetCreditCardStatementsUseCase } from "./application/queries/get-credit-card-statements.use-case";
import { CREDIT_CARD_STATEMENT_DAO } from "./application/daos/credit-card-statement.dao.interface";
import { PrismaCreditCardStatementDao } from "./infrastructure/daos/prisma-credit-card-statement.dao";
import { CreateCreditCardUseCase } from "./application/commands/create-credit-card.use-case";
import { UpdateCreditCardUseCase } from "./application/commands/update-credit-card.use-case";
import { DeleteCreditCardUseCase } from "./application/commands/delete-credit-card.use-case";
import { CreditCardsController } from "./presentation/controllers/credit-cards.controller";
import { UnitOfWorkModule } from "../../infrastructure/unit-of-work/unit-of-work.module";

@Module({
  imports: [UnitOfWorkModule],
  controllers: [CreditCardsController],
  providers: [
    { provide: CREDIT_CARD_REPOSITORY, useClass: PrismaCreditCardRepository },
    { provide: CREDIT_CARD_STATEMENT_DAO, useClass: PrismaCreditCardStatementDao },
    ListCreditCardsUseCase,
    GetCreditCardStatementsUseCase,
    CreateCreditCardUseCase,
    UpdateCreditCardUseCase,
    DeleteCreditCardUseCase,
  ],
  exports: [CREDIT_CARD_REPOSITORY],
})
export class CreditCardsModule {}
