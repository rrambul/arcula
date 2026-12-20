/** One lift-on-hover treatment for every card on the page. */
export const CARD_HOVER = "transition-shadow duration-200 hover:shadow-md";

/** Icon chip colours for the dashboard's stat tiles, light and dark. */
export const TILE_TONES = {
  neutral: "bg-muted text-foreground/80",
  emerald: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400",
} as const;
