"use client";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const DEFAULT_COLOR = "#6366f1";
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

interface Props {
  value?: string | null;
  onChange: (value: string) => void;
  /** id for the native swatch, so a sibling <Label htmlFor> associates with it */
  id?: string;
  /** accessible label for the hex text input */
  ariaLabel?: string;
  className?: string;
}

/**
 * Native color swatch + hex text input that stay in sync: picking a color in the
 * swatch updates the hex field, and typing a hex updates the swatch. Both are
 * controlled, so a single `value`/`onChange` drives them.
 */
export function ColorPicker({ value, onChange, id, ariaLabel, className }: Props) {
  // The native <input type="color"> only accepts a valid hex, so fall back while
  // the text field holds a partial/empty value.
  const swatch = value && HEX_RE.test(value) ? value : DEFAULT_COLOR;

  return (
    <div className={cn("flex gap-2", className)}>
      <Input
        id={id}
        type="color"
        className="h-10 w-14 shrink-0 p-1"
        value={swatch}
        onChange={(e) => onChange(e.target.value)}
      />
      <Input
        aria-label={ariaLabel}
        placeholder={DEFAULT_COLOR}
        className="flex-1"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
