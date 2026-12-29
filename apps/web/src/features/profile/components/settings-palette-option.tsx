"use client";

import { useTranslations } from "next-intl";
import { IconCheck as Check } from "@tabler/icons-react";
import type { MoneyPalette } from "@/lib/money-palette";

/** A made-up month: each kind of money's bar, as a share of the track. */
const PREVIEW = [
  { key: "income", done: 100, scheduled: 0 },
  { key: "expense", done: 54, scheduled: 16 },
  { key: "investment", done: 26, scheduled: 0 },
] as const;

/**
 * One palette as a radio card. `data-palette` on the preview remaps the
 * `--series-*` tokens inside it, so it shows its own colours in the current
 * theme whatever the page uses. The colours are read from the tokens with inline
 * styles: a `bg-series-*` class takes the page's value.
 */
export function SettingsPaletteOption({
  palette,
  checked,
  onSelect,
}: {
  palette: MoneyPalette;
  checked: boolean;
  onSelect: (palette: MoneyPalette) => void;
}) {
  const t = useTranslations("settings.appearance");
  const descriptionId = `palette-${palette}-description`;

  return (
    <label className="relative flex cursor-pointer flex-col gap-4 rounded-md border border-border p-4 transition-colors hover:bg-muted/40 has-[:checked]:border-foreground has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
      <span className="flex items-start justify-between gap-3">
        <span className="space-y-1">
          <span className="block text-sm font-medium">{t(`palettes.${palette}.name`)}</span>
          <span id={descriptionId} className="block text-xs text-muted-foreground">
            {t(`palettes.${palette}.description`)}
          </span>
        </span>
        <input
          type="radio"
          name="money-palette"
          value={palette}
          checked={checked}
          onChange={() => onSelect(palette)}
          aria-label={t(`palettes.${palette}.name`)}
          aria-describedby={descriptionId}
          className="peer sr-only"
        />
        <span
          aria-hidden
          className="flex size-5 shrink-0 items-center justify-center rounded-full border border-muted-foreground text-background peer-checked:border-foreground peer-checked:bg-foreground"
        >
          {checked && <Check className="size-3.5" stroke={3} />}
        </span>
      </span>

      <span aria-hidden data-palette={palette} className="mt-auto block space-y-2">
        {PREVIEW.map(({ key, done, scheduled }) => {
          const color = `var(--series-${key})`;
          return (
            <span key={key} className="grid grid-cols-[5.5rem_1fr] items-center gap-2">
              <span className="truncate text-xs text-muted-foreground">{t(`preview.${key}`)}</span>
              <span className="flex h-2 overflow-hidden rounded-full bg-muted">
                <span style={{ width: `${done}%`, backgroundColor: color }} />
                {scheduled > 0 && (
                  <span
                    style={{
                      width: `${scheduled}%`,
                      backgroundImage: `repeating-linear-gradient(135deg, ${color} 0 3px, transparent 3px 6px)`,
                    }}
                  />
                )}
              </span>
            </span>
          );
        })}
      </span>
    </label>
  );
}
