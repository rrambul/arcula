"use client";

import { useTranslations } from "next-intl";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** The overview while it loads: the two stat tiles and three list cards, in their real shapes. */
export function PurchaseListsSkeleton() {
  const tc = useTranslations("common");
  return (
    <div className="space-y-6" role="status" aria-busy="true" aria-label={tc("loading")}>
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {[0, 1].map((i) => (
          <Card key={i}>
            <CardContent className="space-y-1.5 p-4">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-7 w-24" />
              <Skeleton className="h-3 w-20" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Card key={i}>
            <CardContent className="flex flex-col gap-4 p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <Skeleton className="h-5 w-32" />
                  <Skeleton className="h-3 w-14" />
                </div>
                <Skeleton className="h-6 w-20" />
              </div>
              <div className="space-y-1.5">
                <Skeleton className="h-2 w-full rounded-full" />
                <div className="flex justify-between">
                  <Skeleton className="h-3 w-28" />
                  <Skeleton className="h-3 w-10" />
                </div>
              </div>
              <Skeleton className="ml-auto h-8 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
