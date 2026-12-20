import { Module } from "@nestjs/common";
import { AiModule } from "../../infrastructure/ai/ai.module";
import { AiStatusController } from "./presentation/controllers/ai-status.controller";

/** Presentation only: reports the AI configuration. */
@Module({
  imports: [AiModule],
  controllers: [AiStatusController],
})
export class AiStatusModule {}
