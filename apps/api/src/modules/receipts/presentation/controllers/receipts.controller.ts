import { Controller, Post, Body } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { CurrentUserId } from "../../../../infrastructure/auth/current-user.decorator";
import { ZodValidationPipe } from "../../../../infrastructure/pipes/zod-validation.pipe";
import { scanReceiptSchema, type ScanReceiptInput } from "@arcula/shared-validators";
import { ScanReceiptUseCase } from "../../application/commands/scan-receipt.use-case";

@Controller("receipts")
export class ReceiptsController {
  constructor(private readonly scanReceipt: ScanReceiptUseCase) {}

  // Uncached vision call — keep the per-user budget small.
  @Post("scan")
  @Throttle({ short: { limit: 2, ttl: 1000 }, medium: { limit: 20, ttl: 60_000 } })
  scan(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(scanReceiptSchema)) body: ScanReceiptInput,
  ) {
    return this.scanReceipt.execute(userId, body);
  }
}
