import type { ElementType, ReactNode } from "react";
import { InfoHint } from "@/components/ui/info-hint";

interface SectionHeadingProps {
  icon: ElementType;
  title: string;
  description?: string;
  hint?: string;
  action?: ReactNode;
}

/**
 * The rule under a section title is what turns a run of fifteen cards into four
 * readable chapters — the heading carries an optional action so a section's
 * button sits with its title instead of floating above the cards.
 */
export function SectionHeading({
  icon: Icon,
  title,
  description,
  hint,
  action,
}: SectionHeadingProps) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border/70 pb-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h2 className="text-sm font-semibold leading-none tracking-tight">{title}</h2>
            {hint && <InfoHint text={hint} />}
          </div>
          {description && (
            // Two lines on a phone, where one cut the sentence mid-word.
            <p className="mt-1 line-clamp-2 text-xs text-muted-foreground sm:truncate">
              {description}
            </p>
          )}
        </div>
      </div>
      {action}
    </div>
  );
}
