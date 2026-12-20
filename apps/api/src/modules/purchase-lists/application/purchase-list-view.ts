import type { PurchaseList } from "@arcula/shared-types";
import type { PurchaseListEntity } from "../domain/entities/purchase-list.entity";
import { listTotals } from "./list-totals";

/** The read model every purchase-list endpoint answers with. */
export function toPurchaseListView(list: PurchaseListEntity): PurchaseList {
  const plain = list.toPlain();
  return { ...plain, ...listTotals(plain.items) };
}
