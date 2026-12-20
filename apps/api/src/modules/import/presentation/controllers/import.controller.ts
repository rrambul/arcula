import { Controller, Post, Body } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { CurrentUserId } from "../../../../infrastructure/auth/current-user.decorator";
import { ZodValidationPipe } from "../../../../infrastructure/pipes/zod-validation.pipe";
import {
  importPreviewSchema,
  importCommitSchema,
  type ImportPreviewInput,
  type ImportCommitInput,
} from "@arcula/shared-validators";
import { PreviewImportUseCase } from "../../application/commands/preview-import.use-case";
import { CommitImportUseCase } from "../../application/commands/commit-import.use-case";

@Controller("import")
export class ImportController {
  constructor(
    private readonly previewImport: PreviewImportUseCase,
    private readonly commitImport: CommitImportUseCase,
  ) {}

  // Uncached AI column mapping — keep the per-user budget small.
  @Post("preview")
  @Throttle({ short: { limit: 2, ttl: 1000 }, medium: { limit: 20, ttl: 60_000 } })
  preview(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(importPreviewSchema)) body: ImportPreviewInput,
  ) {
    return this.previewImport.execute(userId, body);
  }

  @Post("commit")
  commit(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(importCommitSchema)) body: ImportCommitInput,
  ) {
    return this.commitImport.execute(userId, body);
  }
}
