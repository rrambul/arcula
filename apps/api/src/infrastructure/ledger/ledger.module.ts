import { Global, Module } from "@nestjs/common";
import { LinkedTransactionsService } from "./linked-transactions.service";

/**
 * Global for the same reason OwnershipModule is: the investment and fund
 * repositories both write linked transactions, and the feature modules still
 * import it explicitly so they compile in isolation.
 */
@Global()
@Module({
  providers: [LinkedTransactionsService],
  exports: [LinkedTransactionsService],
})
export class LedgerModule {}
