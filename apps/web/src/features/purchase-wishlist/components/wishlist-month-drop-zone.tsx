"use client";

import { useDroppable } from "@dnd-kit/core";
import { monthDropId } from "../lib/list";
import { cn } from "@/lib/utils";

/** Empty drop zone shown while dragging, for a month with no items yet. */
export function WishlistMonthDropZone({ month, label }: { month: string; label: string }) {
  const { setNodeRef, isOver } = useDroppable({ id: monthDropId(month) });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "m-3 flex items-center justify-center rounded-md border border-dashed px-4 py-3 text-xs text-muted-foreground transition-colors",
        isOver && "border-primary bg-primary/10 text-primary",
      )}
    >
      {label}
    </div>
  );
}
