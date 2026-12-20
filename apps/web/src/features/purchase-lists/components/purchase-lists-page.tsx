"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { IconListCheck as ListCheck, IconPlus as Plus } from "@tabler/icons-react";
import { usePurchaseLists } from "../api/use-purchase-lists";
import { usePurchaseListFits } from "@/features/purchase-wishlist/api/use-purchase-list-fits";
import { PurchaseListCard } from "./purchase-list-card";
import { PurchaseListsStats } from "./purchase-lists-stats";
import { PurchaseListsSkeleton } from "./purchase-lists-skeleton";
import { PurchaseListFormDialog } from "./purchase-list-form-dialog";
import { PlanPurchaseListDialog, type PlanListTarget } from "./plan-purchase-list-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { useDialogState } from "@/lib/use-dialog-state";

/** The overview: every list as a card, with create and "Add to month". */
export function PurchaseListsPage() {
  const t = useTranslations("purchaseLists");
  const tc = useTranslations("common");
  const router = useRouter();
  const { data: lists, isLoading, error, refetch } = usePurchaseLists();
  const fits = usePurchaseListFits();
  const dialog = useDialogState<{ create: undefined; plan: PlanListTarget }>();

  const header = (
    <PageHeader title={t("title")} description={t("description")} guide="purchaseLists">
      <Button size="sm" onClick={() => dialog.open("create")}>
        <Plus className="mr-2 h-4 w-4" />
        {t("newList")}
      </Button>
    </PageHeader>
  );

  let body: ReactNode;
  if (isLoading) {
    body = <PurchaseListsSkeleton />;
  } else if (error) {
    body = (
      <Alert variant="destructive">
        <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
          <span>
            {tc("failedToLoad", { feature: t("title").toLowerCase(), message: error.message })}
          </span>
          <Button onClick={() => void refetch()} variant="outline" size="sm">
            {tc("tryAgain")}
          </Button>
        </AlertDescription>
      </Alert>
    );
  } else if (!lists || lists.length === 0) {
    body = (
      <EmptyState
        icon={ListCheck}
        title={t("noLists")}
        description={t("noListsDescription")}
        actionLabel={t("createFirstList")}
        onAction={() => dialog.open("create")}
      />
    );
  } else {
    body = (
      <>
        <PurchaseListsStats lists={lists} />
        <div className="motion-stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {lists.map((list) => (
            <PurchaseListCard
              key={list.id}
              list={list}
              fit={fits.get(list.id)}
              onPlan={(l) => dialog.open("plan", { list: l })}
            />
          ))}
        </div>
      </>
    );
  }

  return (
    <div className="space-y-6">
      {header}
      {body}
      <PurchaseListFormDialog
        open={dialog.isOpen("create")}
        onOpenChange={dialog.onOpenChange("create")}
        onCreated={(created) => router.push(`/purchase-lists/${created.id}`)}
      />
      <PlanPurchaseListDialog target={dialog.targetOf("plan")} onClose={dialog.onClose("plan")} />
    </div>
  );
}
