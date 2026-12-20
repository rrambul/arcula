import type { ReactNode } from "react";

/**
 * The page header bar that stays at the top while the page scrolls, for pages
 * several screens tall whose month selector you keep reaching for.
 */
export function StickyPageBar({
  children,
  stuck = true,
}: {
  children: ReactNode;
  /** False renders a plain wrapper, so a page that sticks its header in one view only keeps the same tree (and its state) when the view changes. */
  stuck?: boolean;
}) {
  if (!stuck) return <div>{children}</div>;
  return (
    // A sticky `top` counts from inside the scroll container's padding, so the
    // negative top (the padding: 56px on phones, 24px from md) sticks the bar
    // to the very top instead of leaving a band the content shows through. No
    // negative margin: pulling the bar up over the padding covered the beta
    // notice above it.
    <div className="sticky -top-14 z-20 -mx-4 border-b border-border/60 bg-background/95 px-4 py-3 backdrop-blur-md md:-top-6 md:-mx-6 md:px-6">
      {children}
    </div>
  );
}
