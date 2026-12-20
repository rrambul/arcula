import { Skeleton } from "@/components/ui/skeleton";

/** The profile form's shape while the profile loads. */
export function SettingsProfileSkeleton() {
  return (
    <div aria-hidden className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-10 w-full" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
      <div className="flex justify-end border-t border-border pt-4">
        <Skeleton className="h-10 w-36" />
      </div>
    </div>
  );
}
