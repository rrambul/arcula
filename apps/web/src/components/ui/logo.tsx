"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";
import { IS_BETA } from "@/lib/app-version";

/**
 * Arcula logo mark: an emerald "coin" with a rising line and a fortune spark.
 * The gradient id is unique per instance (useId) — the sidebar renders the
 * mark in two <aside>s (one display:none), and a shared id made the fill
 * resolve to the hidden one, breaking the coin in light mode. A caller that
 * renders several marks at fixed places (the sidebar) passes its own
 * `gradientId`, which is the same on the server and the client whatever the
 * tree above looks like.
 */
export function LogoMark({ className, gradientId }: { className?: string; gradientId?: string }) {
  const generated = `arcula-${useId().replace(/:/g, "")}`;
  const gid = gradientId ?? generated;
  return (
    <svg viewBox="0 0 32 32" fill="none" className={cn("h-7 w-7", className)} aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#10b981" />
          <stop offset="1" stopColor="#047857" />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="16" fill={`url(#${gid})`} />
      <circle cx="16" cy="16" r="12.5" fill="none" stroke="#ffffff" strokeOpacity="0.22" />
      <polyline
        points="8.5,20.5 13.5,15.5 18.5,18 23,10.8"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="23" cy="10.8" r="2.4" fill="#6ee7b7" />
    </svg>
  );
}

export function Logo({
  className,
  wordmark = true,
  gradientId,
  badgeClassName,
}: {
  className?: string;
  wordmark?: boolean;
  /** A fixed id for the mark's gradient; see LogoMark. */
  gradientId?: string;
  /** Extra classes for the Beta badge (the landing header hides it on narrow phones). */
  badgeClassName?: string;
}) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <LogoMark gradientId={gradientId} />
      {wordmark && (
        <span className="flex items-center gap-1.5">
          <span className="font-display text-xl font-semibold tracking-tight">Arcula</span>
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
