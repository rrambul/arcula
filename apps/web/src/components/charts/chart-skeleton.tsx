import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * Holds a lazily loaded chart's place while recharts downloads. Give it the
 * chart's own height (small screens and `sm:` up) so nothing shifts when the
 * chart arrives.
 */
export function ChartSkeleton({ className }: { className?: string }) {
  return <Skeleton className={cn("w-full", className)} aria-hidden="true" />;
}
