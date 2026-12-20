import { cn } from "@/lib/utils";
import { InfoHint } from "@/components/ui/info-hint";
import { HelpButton } from "@/features/guides";

interface PageHeaderProps {
  title: string;
  description?: string;
  /** Optional plain-language explanation of what this page/section is. */
  hint?: string;
  /** Optional guide key — renders a "?" help button opening the feature guide. */
  guide?: string;
  children?: React.ReactNode;
  className?: string;
  /** Extra classes on the description, e.g. to hide it on phones. */
  descriptionClassName?: string;
}

export function PageHeader({
  title,
  description,
  hint,
  guide,
  children,
  className,
  descriptionClassName,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <div>
        <div className="flex items-center gap-2">
          <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            {title}
          </h1>
          {hint && <InfoHint text={hint} label={title} />}
          {guide && <HelpButton guideKey={guide} />}
        </div>
        {description && (
          <p className={cn("text-pretty text-sm text-muted-foreground", descriptionClassName)}>
            {description}
          </p>
        )}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2 sm:gap-3">{children}</div>}
    </div>
  );
}
