import type { Icon } from "@tabler/icons-react";

/** Icon + title + copy under a hairline, for the Brazil and privacy rows. Not a card: the row is the structure. */
export function LandingFeatureItem({
  Icon,
  title,
  desc,
}: {
  Icon: Icon;
  title: string;
  desc: string;
}) {
  return (
    <div className="border-t border-border pt-5">
      <h3 className="flex items-center gap-2 font-semibold">
        <Icon aria-hidden className="h-5 w-5 shrink-0 text-primary" />
        {title}
      </h3>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{desc}</p>
    </div>
  );
}
