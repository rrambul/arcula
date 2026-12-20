"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { IconListCheck as ListCheck, IconPlus as Plus } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";

/**
 * Page title, description, guide link and the "add item" / purchase list
 * buttons. With a list ready to plan, the second button plans one into a month;
 * with none, it goes to purchase lists to make one, instead of opening a dialog
 * that can only say there is nothing to pick.
 */
export function WishlistPageHeader({
  onAdd,
  onAddList,
  canPlanList,
}: {
  onAdd: () => void;
  onAddList: () => void;
  canPlanList: boolean;
}) {
  const t = useTranslations("wishlist");
  return (
    <PageHeader title={t("title")} description={t("description")} guide="wishlist">
      {canPlanList ? (
        <Button onClick={onAddList} size="sm" variant="outline">
          <ListCheck className="mr-2 h-4 w-4" />
          {t("addPurchaseList")}
        </Button>
      ) : (
        <Button asChild size="sm" variant="outline">
          <Link href="/purchase-lists">
            <ListCheck className="mr-2 h-4 w-4" />
            {t("createPurchaseList")}
          </Link>
        </Button>
      )}
      <Button onClick={onAdd} size="sm">
        <Plus className="mr-2 h-4 w-4" />
        {t("addItem")}
      </Button>
    </PageHeader>
  );
}
