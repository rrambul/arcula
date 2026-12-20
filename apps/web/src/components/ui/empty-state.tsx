import type { ReactNode } from "react";
import type { Icon as LucideIcon } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  /** Optional short "how it works" bullets shown below the description. */
  tips?: string[];
  actionLabel?: string;
  onAction?: () => void;
  /** The main action's button style: outline by default; "default" when it is the page's one next step. */
  actionVariant?: "default" | "outline";
  className?: string;
  /** More actions, shown before the main one (e.g. "Copy from last month"). */
  children?: ReactNode;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  tips,
  actionLabel,
  onAction,
  actionVariant = "outline",
  className,
  children,
}: EmptyStateProps) {
  return (
    <div
      role="status"
      className={cn(
        "animate-fade-up flex flex-col items-center justify-center rounded-lg border border-dashed border-border px-4 py-12",
        className,
      )}
    >
      <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <Icon className="h-8 w-8" aria-hidden="true" />
      </span>
      <p className="mb-1 text-base font-semibold">{title}</p>
      {description && (
        <p className="mb-4 max-w-sm text-center text-sm text-muted-foreground">{description}</p>
      )}
      {tips && tips.length > 0 && (
        <ul className="mb-4 max-w-sm list-disc space-y-1 pl-5 text-left text-xs text-muted-foreground">
          {tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      )}
      {(children || (actionLabel && onAction)) && (
        <div className="flex flex-wrap items-center justify-center gap-2 px-4">
          {children}
          {actionLabel && onAction && (
            <Button variant={actionVariant} size="sm" onClick={onAction}>
              {actionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
