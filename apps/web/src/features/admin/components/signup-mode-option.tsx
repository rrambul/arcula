"use client";

import { cn } from "@/lib/utils";

/** One choice of the sign-up mode: a radio with its label and a line on what it means. */
export function SignupModeOption({
  value,
  checked,
  disabled,
  label,
  hint,
  onSelect,
}: {
  value: string;
  checked: boolean;
  disabled: boolean;
  label: string;
  hint: string;
  onSelect: () => void;
}) {
  const id = `signup-mode-${value}`;
  return (
    <label
      htmlFor={id}
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-md border px-4 py-3 transition-colors",
        checked ? "border-primary/40 bg-primary/5" : "border-border hover:bg-muted/40",
        disabled && "cursor-not-allowed opacity-60",
      )}
    >
      <input
        id={id}
        type="radio"
        name="signup-mode"
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={onSelect}
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-hint`}
        className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
      />
      <span className="space-y-0.5">
        <span id={`${id}-label`} className="block text-sm font-medium">
          {label}
        </span>
        <span id={`${id}-hint`} className="block text-xs text-muted-foreground">
          {hint}
        </span>
      </span>
    </label>
  );
}
