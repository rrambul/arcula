"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import type { PurchaseList, PurchaseListItem } from "@arcula/shared-types";
import { IconListSearch as ListSearch } from "@tabler/icons-react";
import {
  usePurchaseList,
  useReorderPurchaseListItems,
  useUpdatePurchaseListItem,
} from "../api/use-purchase-lists";
import { moveInView } from "../lib/purchase-list-math";
import { useBoughtLast } from "../lib/use-bought-last";
import { PurchaseListDetailHeader } from "./purchase-list-detail-header";
import { PurchaseListItems } from "./purchase-list-items";
import { PurchaseListDetailSkeleton } from "./purchase-list-detail-skeleton";
import { PurchaseListItemDialog, type ListItemTarget } from "./purchase-list-item-dialog";
import { PurchaseListItemDeleteDialog } from "./purchase-list-item-delete-dialog";
import { PurchaseListFormDialog } from "./purchase-list-form-dialog";
import { PurchaseListDeleteDialog } from "./purchase-list-delete-dialog";
import { PlanPurchaseListDialog, type PlanListTarget } from "./plan-purchase-list-dialog";
import { PurchaseListMarkAllDialog } from "./purchase-list-mark-all-dialog";
import { usePurchaseListFits } from "@/features/purchase-wishlist/api/use-purchase-list-fits";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api-error";
import { useDialogState } from "@/lib/use-dialog-state";

/** One list: its header and totals, the quick-add row, and the items. */
export function PurchaseListDetail({ id }: { id: string }) {
  const t = useTranslations("purchaseLists");
  const tc = useTranslations("common");
  const router = useRouter();
  const { data: list, isLoading, error, refetch } = usePurchaseList(id);
  const { mutate: updateItem } = useUpdatePurchaseListItem();
  const reorder = useReorderPurchaseListItems();
  const fits = usePurchaseListFits();
  const [boughtLast, setBoughtLast] = useBoughtLast();
  const dialog = useDialogState<{
    rename: PurchaseList;
    delete: PurchaseList;
    plan: PlanListTarget;
    markAll: PurchaseList;
    editItem: ListItemTarget;
    deleteItem: ListItemTarget;
  }>();

  if (isLoading) {
    return <PurchaseListDetailSkeleton />;
  }

  if (error || !list) {
    // A bad or foreign id answers 404 (400 for a malformed one): nothing to retry.
    const missing = error instanceof ApiError && (error.isNotFound || error.statusCode === 400);
    return (
      <div className="flex animate-fade-up flex-col items-center gap-3 rounded-lg border border-dashed py-12 text-center">
        <ListSearch className="h-10 w-10 text-muted-foreground" aria-hidden="true" />
        <p className="font-semibold">{missing ? t("notFound") : t("title")}</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          {missing
            ? t("notFoundDescription")
            : tc("failedToLoad", {
                feature: t("title").toLowerCase(),
                message: error?.message ?? "",
              })}
        </p>
        <div className="flex gap-2">
          {!missing && (
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              {tc("tryAgain")}
            </Button>
          )}
          <Button asChild size="sm" variant={missing ? "default" : "ghost"}>
            <Link href="/purchase-lists">{t("backToLists")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  const target = (item: PurchaseListItem): ListItemTarget => ({ listId: list.id, item });
  const handleMove = (item: PurchaseListItem, direction: "up" | "down") => {
    const orderedIds = moveInView(list.items, item.id, direction, boughtLast);
    // Optimistic: a failure rolls the order back in the hook.
    if (orderedIds) reorder.mutate({ listId: list.id, orderedIds });
  };

  return (
    <div className="space-y-6">
      <PurchaseListDetailHeader
        list={list}
        fit={fits.get(list.id)}
        onRename={() => dialog.open("rename", list)}
        onDelete={() => dialog.open("delete", list)}
        onPlan={() => dialog.open("plan", { list })}
      />

      <PurchaseListItems
        list={list}
        reorderPending={reorder.isPending}
        boughtLast={boughtLast}
        onBoughtLastChange={setBoughtLast}
        onMarkAll={() => dialog.open("markAll", list)}
        onToggleBought={(i) =>
          updateItem({ listId: list.id, itemId: i.id, data: { bought: !i.bought } })
        }
        onMove={handleMove}
        onEdit={(i) => dialog.open("editItem", target(i))}
        onDelete={(i) => dialog.open("deleteItem", target(i))}
      />

      <PurchaseListFormDialog
        open={dialog.isOpen("rename")}
        onOpenChange={dialog.onOpenChange("rename")}
        list={dialog.targetOf("rename") ?? undefined}
      />
      <PurchaseListDeleteDialog
        target={dialog.targetOf("delete")}
        onClose={dialog.onClose("delete")}
        onDeleted={() => router.push("/purchase-lists")}
      />
      <PlanPurchaseListDialog target={dialog.targetOf("plan")} onClose={dialog.onClose("plan")} />
      <PurchaseListMarkAllDialog
        target={dialog.targetOf("markAll")}
        onClose={dialog.onClose("markAll")}
      />
      <PurchaseListItemDialog
        target={dialog.targetOf("editItem")}
        onClose={dialog.onClose("editItem")}
      />
      <PurchaseListItemDeleteDialog
        target={dialog.targetOf("deleteItem")}
        onClose={dialog.onClose("deleteItem")}
      />
    </div>
  );
}
