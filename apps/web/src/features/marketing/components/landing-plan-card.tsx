// See landing-page.tsx for why the icons come from the SSR build and state their own weight.
import { IconCheck } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";

/** A pricing plan. Links out with a plain <a>, never next/link (see landing-page.tsx). */
export function LandingPlanCard({
  name,
  price,
  period,
  badge,
  tagline,
  features,
  cta,
  note,
  highlighted,
  comingSoon,
}: {
  name: string;
  price: string;
  period?: string;
  badge?: string;
  tagline: string;
  features: string[];
  cta: string;
  note?: string;
  highlighted?: boolean;
  comingSoon?: boolean;
}) {
  return (
    <div
      className={`flex flex-col rounded-3xl border bg-card p-7 ${
        highlighted ? "border-primary shadow-lg shadow-primary/10" : "border-border"
      }`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-display text-xl font-semibold">{name}</h3>
        {badge && (
          <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">
            {badge}
          </span>
        )}
      </div>
      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="font-display text-3xl font-bold tracking-tight tabular-nums">{price}</span>
        {period && <span className="text-sm text-muted-foreground">/ {period}</span>}
      </div>
      <p className="mt-1.5 text-sm text-muted-foreground">{tagline}</p>
      <ul className="mt-5 space-y-2.5">
        {features.map((f) => (
          <li key={f} className="flex items-start gap-2 text-sm">
            <IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" stroke={2.5} />
            <span>{f}</span>
          </li>
        ))}
      </ul>
      <div className="mt-7">
        {/* A plan you cannot buy yet gets a disabled button, not a sign-up link
            that would quietly drop you into the free tier. */}
        {comingSoon ? (
          <Button variant="outline" className="w-full" disabled>
            {cta}
          </Button>
        ) : (
          <Button asChild variant={highlighted ? "default" : "outline"} className="w-full">
            <a href="/signup">{cta}</a>
          </Button>
        )}
        {note && <p className="mt-3 text-center text-xs text-muted-foreground">{note}</p>}
      </div>
    </div>
  );
}
