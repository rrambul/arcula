import * as React from "react";
import { currencySymbol } from "@/lib/money-input";
import { cn } from "@/lib/utils";
import { Input } from "./input";

/**
 * A money field: the currency symbol in front, a decimal keypad on phones and
 * text input, so "2.500,50" can be typed the Brazilian way. Read the value
 * with `parseMoneyInput` (`@/lib/money-input`).
 */
const MoneyInput = React.forwardRef<
  HTMLInputElement,
  Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">
>(({ className, ...props }, ref) => (
  <div className="relative">
    <span
      aria-hidden
      className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground"
    >
      {currencySymbol()}
    </span>
    <Input
      ref={ref}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      className={cn("pl-10 tabular-nums", className)}
      {...props}
    />
  </div>
));
MoneyInput.displayName = "MoneyInput";

export { MoneyInput };
