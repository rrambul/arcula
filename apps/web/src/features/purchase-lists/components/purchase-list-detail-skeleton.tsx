"use client";

import { useTranslations } from "next-intl";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeaderSkeleton } from "@/components/ui/page-skeleton";

/** One list while it loads: header, the summary card, the quick-add row and a few items. */
export function PurchaseListDetailSkeleton() {
  const tc = useTranslations("common");
  return (
    <div className="space-y-6" role="status" aria-busy="true" aria-label={tc("loading")}>
      <div className="space-y-4">
        <Skeleton className="h-4 w-20" />
        <PageHeaderSkeleton />
        <Card>
          <CardContent className="grid grid-cols-2 gap-x-4 gap-y-4 p-4 sm:grid-cols-[auto_auto_minmax(0,1fr)] sm:items-center sm:gap-x-10 sm:p-5">
            {[0, 1].map((i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-7 w-28" />
              </div>
            ))}
            <div className="col-span-2 space-y-1.5 sm:col-span-1">
              <Skeleton className="h-2 w-full rounded-full" />
              <Skeleton className="h-3 w-40" />
              <Skeleton className="h-3 w-28" />
            </div>
          </CardContent>
        </Card>
      </div>
      <Card className="overflow-hidden">
        <div className="flex gap-2 border-b bg-muted/30 px-4 py-3">
          <Skeleton className="h-9 flex-1" />
          <Skeleton className="hidden h-9 w-32 sm:block" />
          <Skeleton className="h-9 w-20" />
          <Skeleton className="h-9 w-20" />
        </div>
        <ul className="divide-y">
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="flex items-center gap-3 px-4 py-3">
              <Skeleton className="h-5 w-5 shrink-0 rounded" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-4" style={{ width: `${40 + ((i * 17) % 30)}%` }} />
                <Skeleton className="h-3 w-20" />
              </div>
              <Skeleton className="h-4 w-16" />
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
