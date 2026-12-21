"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";
import { IS_BETA } from "@/lib/app-version";
import { markTree } from "@/lib/brand/mark";
import { renderSvgNode } from "@/lib/brand/render-svg";

/**
 * Arcula logo mark: a flat household chest with its lock on a hasp across the
 * seam ("arcula" is Latin for little chest). The drawing comes from
 * `lib/brand/mark.ts`, which picks a pixel drawing below 40 px. The chest
 * takes the text colour; the hasp takes `--brand-hasp`, so both follow the
 * theme. The mask ids are unique per instance (useId): the sidebar renders the
 * mark in two <aside>s (one display:none), and a shared id made the mask
 * resolve to the hidden one. A caller that renders several marks at fixed
 * places (the sidebar) passes its own `idPrefix`, which is the same on the
 * server and the client whatever the tree above looks like.
 */
export function LogoMark({
  size = 28,
  className,
  idPrefix,
}: {
  /** Rendered width and height in px. */
  size?: number;
  className?: string;
  /** A fixed prefix for the mark's mask ids; see above. */
  idPrefix?: string;
}) {
  const generated = `arcula-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const tree = markTree({
    size,
    body: "currentColor",
    accent: "var(--brand-hasp)",
    idPrefix: idPrefix ?? generated,
  });
  return renderSvgNode({
    ...tree,
    attrs: {
      ...tree.attrs,
      class: cn("shrink-0", className),
      "aria-hidden": "true",
      focusable: "false",
    },
  });
}

export function Logo({
  className,
  wordmark = true,
  idPrefix,
  badgeClassName,
}: {
  className?: string;
  wordmark?: boolean;
  /** A fixed prefix for the mark's mask ids; see LogoMark. */
  idPrefix?: string;
  /** Extra classes for the Beta badge (the landing header hides it on narrow phones). */
  badgeClassName?: string;
}) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <LogoMark size={32} idPrefix={idPrefix} />
      {wordmark && (
        <span className="flex items-center gap-1.5">
          <span className="font-display text-xl font-extrabold tracking-[-0.035em]">Arcula</span>
          {IS_BETA && <BetaBadge className={badgeClassName} />}
        </span>
      )}
    </span>
  );
}

/** Small pill marking the app as a pre-release build. */
export function BetaBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-semibold uppercase leading-none tracking-wide text-amber-800 dark:text-amber-400",
        className,
      )}
    >
      Beta
    </span>
  );
}
