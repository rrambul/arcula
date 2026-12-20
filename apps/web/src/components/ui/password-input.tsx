"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { IconEye as Eye } from "@tabler/icons-react";
import { IconEyeOff as EyeOff } from "@tabler/icons-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type PasswordInputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">;

/**
 * A password field with a button that shows what was typed. On a phone it is
 * the only way to check a password before sending it. The button keeps one
 * name ("Show password") and reports its state with `aria-pressed`.
 */
export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ className, id, disabled, ...props }, ref) => {
    const t = useTranslations("common");
    const [shown, setShown] = React.useState(false);

    return (
      <div className="relative">
        <Input
          ref={ref}
          id={id}
          type={shown ? "text" : "password"}
          disabled={disabled}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className={cn("pr-12", className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setShown((value) => !value)}
          disabled={disabled}
          aria-pressed={shown}
          aria-controls={id}
          aria-label={t("showPassword")}
          // The button is as tall as the field; the ::before strip widens its hit area to 44px.
          className="absolute right-0 top-0 flex h-10 w-11 items-center justify-center rounded-md text-muted-foreground transition-colors before:absolute before:inset-x-0 before:-inset-y-0.5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
        >
          {shown ? (
            <EyeOff className="size-4" aria-hidden />
          ) : (
            <Eye className="size-4" aria-hidden />
          )}
        </button>
      </div>
    );
  },
);
PasswordInput.displayName = "PasswordInput";
