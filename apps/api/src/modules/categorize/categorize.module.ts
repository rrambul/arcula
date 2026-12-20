import { Module } from "@nestjs/common";
import { AiModule } from "../../infrastructure/ai/ai.module";
import { CategoriesModule } from "../categories/categories.module";
import { CategorizeController } from "./presentation/controllers/categorize.controller";
import { SuggestCategoryUseCase } from "./application/queries/suggest-category.use-case";

@Module({
  imports: [AiModule, CategoriesModule],
  controllers: [CategorizeController],
  providers: [SuggestCategoryUseCase],
})
export class CategorizeModule {}
