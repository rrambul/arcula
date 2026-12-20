"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { type Icon, IconRefresh as RefreshCw } from "@tabler/icons-react";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AiGeneratedAt } from "./ai-generated-at";

interface AiCardShellProps {
  /** The feature's icon, on the empty state's call to action. */
  icon: Icon;
  title: string;
  description: string;
  isFetching: boolean;
  isError: boolean;
  /** The failure was AI being off or unavailable (a 503): no retry is offered, it cannot work now. */
  isUnavailable?: boolean;
  /** Whether a result was ever generated (shows the result slot and the regenerate button). */
  hasResult: boolean;
  /** When the shown result was generated (ISO), so a result kept from days ago reads as such. */
  generatedAt?: string;
  onGenerate: () => void;
  /** Accessible label of the small regenerate button shown once there is a result. */
  regenerateLabel: string;
  /** The skeleton lines shown while generating. */
  skeleton: ReactNode;
  skeletonClassName?: string;
  errorText: string;
  retryLabel: string;
  /** What the empty state says before the first generation. */
  prompt: string;
  /** The empty state's call to action. */
  ctaLabel: string;
  emptyClassName?: string;
  /** The title's heading level; h2 where the card sits right under the page's h1. */
  titleAs?: "h2" | "h3";
  /** The result, rendered once there is one and nothing is loading or failed. */
  children: ReactNode;
}

/**
 * The four-state card every generate-on-demand AI feature renders: a plain
 * header with a regenerate button, a skeleton while generating, an error with
 * retry, an empty state with the call to action, and the result slot. No icon
 * chips: like the dashboard's cards, the title carries the card.
 */
export function AiCardShell({
  icon: FeatureIcon,
  title,
  description,
  isFetching,
  isError,
  isUnavailable = false,
  hasResult,
  generatedAt,
  onGenerate,
  regenerateLabel,
  skeleton,
  skeletonClassName = "space-y-2",
  errorText,
  retryLabel,
  prompt,
  ctaLabel,
  emptyClassName = "py-4",
  titleAs = "h3",
  children,
}: AiCardShellProps) {
  const t = useTranslations("common");
  const showResult = !isFetching && !isError && hasResult;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <CardTitle as={titleAs} className="text-base">
              {title}
            </CardTitle>
            <CardDescription>{description}</CardDescription>
            {showResult && <AiGeneratedAt value={generatedAt} className="mt-1 block" />}
          </div>
          {hasResult && (
            <Button
              variant="ghost"
              size="sm"
              className="shrink-0"
              onClick={onGenerate}
              disabled={isFetching}
              aria-label={regenerateLabel}
            >
              <RefreshCw className={cn("h-4 w-4", isFetching && "motion-safe:animate-spin")} />
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {isFetching && (
          <div className={skeletonClassName} aria-busy="true">
            {/* Generating takes 5 to 20 seconds: say so, not just grey bars. */}
            <p role="status" className="text-xs text-muted-foreground">
              {t("aiGenerating")}
            </p>
            {skeleton}
          </div>
        )}

        {!isFetching && isError && (
          <div className="flex flex-col items-center gap-2 py-2 text-center">
            <p
              role="alert"
              className={cn(
                "text-sm",
                isUnavailable ? "text-muted-foreground" : "text-destructive",
              )}
            >
              {isUnavailable ? t("aiUnavailable") : errorText}
            </p>
            {!isUnavailable && (
              <Button variant="outline" size="sm" onClick={onGenerate}>
                {retryLabel}
              </Button>
            )}
          </div>
        )}

        {showResult && children}

        {!isFetching && !isError && !hasResult && (
          <div className={cn("flex flex-col items-center gap-3", emptyClassName, "text-center")}>
            <p className="text-sm text-muted-foreground">{prompt}</p>
            <Button onClick={onGenerate} size="sm" variant="outline">
              <FeatureIcon className="mr-2 h-4 w-4" />
              {ctaLabel}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
