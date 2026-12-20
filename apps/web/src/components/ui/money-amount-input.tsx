"use client";

import { useState, type ComponentProps } from "react";
import { formatMoneyInput, parseMoneyInput } from "@/lib/money-input";
import { MoneyInput } from "./money-input";

const toText = (value: number, locale: string) =>
  Number.isFinite(value) ? formatMoneyInput(value, locale) : "";

/**
 * A MoneyInput bound to a number (a react-hook-form Controller's field): it
 * shows a stored 150.5 as "150,50" in Portuguese, reports what is typed as a
 * number (NaN while blank), and rewrites its text when the number changes
 * from outside, e.g. a form reset or a scanned receipt.
 */
export function MoneyAmountInput({
  value,
  onValueChange,
  locale,
  ...props
}: Omit<ComponentProps<typeof MoneyInput>, "value" | "onChange"> & {
  value: number;
  onValueChange: (value: number) => void;
  locale: string;
}) {
  const [text, setText] = useState(() => toText(value, locale));
  const [synced, setSynced] = useState(value);

  // Typing already set the value its text parses to; any other change came
  // from outside, so the text follows it. (Object.is treats NaN as NaN.)
  if (!Object.is(value, synced)) {
    setSynced(value);
    if (!Object.is(parseMoneyInput(text, locale), value)) setText(toText(value, locale));
  }

  return (
    <MoneyInput
      {...props}
      value={text}
      onChange={(event) => {
        const next = event.target.value;
        const parsed = parseMoneyInput(next, locale);
        setText(next);
        setSynced(parsed);
        onValueChange(parsed);
      }}
    />
  );
}
