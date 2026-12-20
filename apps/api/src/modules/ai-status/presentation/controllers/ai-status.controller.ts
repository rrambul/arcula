import { Controller, Get, Inject } from "@nestjs/common";
import {
  AI_PROVIDER,
  type AiProviderInfo,
  type IAiProvider,
} from "../../../../infrastructure/ai/ai-provider.interface";

/**
 * What the admin configured: AI on or off, the provider, the models, and
 * whether data leaves the server. Settings shows it, and the app shows it once
 * before a user's first AI request. Never includes the API key.
 */
@Controller("ai")
export class AiStatusController {
  constructor(@Inject(AI_PROVIDER) private readonly ai: IAiProvider) {}

  @Get("status")
  status(): AiProviderInfo {
    return this.ai.info();
  }
}
