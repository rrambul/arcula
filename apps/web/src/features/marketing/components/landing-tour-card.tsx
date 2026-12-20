import type { Icon } from "@tabler/icons-react";

/** A tour tile: title with its icon, description and an illustrative fragment below. */
export function LandingTourCard({
  Icon,
  title,
  desc,
  children,
  className,
}: {
  Icon: Icon;
  title: string;
  desc: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col rounded-2xl border border-border bg-card p-5 ${className ?? ""}`}
    >
      <h3 className="flex items-center gap-2 font-semibold">
        <Icon aria-hidden className="h-5 w-5 shrink-0 text-primary" />
        {title}
      </h3>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{desc}</p>
      <div className="mt-4 flex-1">{children}</div>
    </div>
  );
}
