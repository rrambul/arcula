import type { Icon } from "@tabler/icons-react";

/** A capability in the AI list: its icon beside a title and a line of copy. */
export function LandingFeatureRow({
  Icon,
  title,
  desc,
}: {
  Icon: Icon;
  title: string;
  desc: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <Icon aria-hidden className="mt-px h-5 w-5 shrink-0 text-primary" />
      <div className="min-w-0">
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{desc}</p>
      </div>
    </div>
  );
}
