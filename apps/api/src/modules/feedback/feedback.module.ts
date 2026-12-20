import { Module } from "@nestjs/common";
import { FEEDBACK_REPOSITORY } from "./domain/repositories/feedback.repository.interface";
import { PrismaFeedbackRepository } from "./infrastructure/repositories/prisma-feedback.repository";
import { CreateFeedbackUseCase } from "./application/commands/create-feedback.use-case";
import { FeedbackController } from "./presentation/controllers/feedback.controller";
import { UnitOfWorkModule } from "../../infrastructure/unit-of-work/unit-of-work.module";

@Module({
  imports: [UnitOfWorkModule],
  controllers: [FeedbackController],
  providers: [
    { provide: FEEDBACK_REPOSITORY, useClass: PrismaFeedbackRepository },
    CreateFeedbackUseCase,
  ],
})
export class FeedbackModule {}
