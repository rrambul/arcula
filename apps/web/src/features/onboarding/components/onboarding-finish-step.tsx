"use client";

import { useTranslations } from "next-intl";
import { IconCircleCheckFilled } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";

interface OnboardingFinishStepProps {
  isPending: boolean;
  /** Marks onboarding done and leaves for the given path. */
  onFinish: (path: string) => void;
}

/** Step 3: done — pick where to go first. */
export function OnboardingFinishStep({ isPending, onFinish }: OnboardingFinishStepProps) {
  const t = useTranslations("onboarding");

  return (
    <div className="space-y-5">
      <div className="flex justify-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-primary">
          <IconCircleCheckFilled className="h-9 w-9" />
        </div>
      </div>
      <div className="space-y-2">
        {/* Income first: the dashboard's "still available to spend" starts
            from the month's income, so it is the first thing worth entering. */}
        <Button
          className="w-full"
          onClick={() => onFinish("/transactions?new=1&type=income")}
          disabled={isPending}
        >
          {isPending ? t("saving") : t("finishAddIncome")}
        </Button>
        <Button
          variant="outline"
          className="w-full"
          onClick={() => onFinish("/transactions?new=1")}
          disabled={isPending}
        >
          {t("finishAddTransaction")}
        </Button>
        <Button
          variant="outline"
          className="w-full"
          onClick={() => onFinish("/budget-groups")}
          disabled={isPending}
        >
          {t("finishSetBudget")}
        </Button>
        <Button
          variant="ghost"
          className="w-full"
          onClick={() => onFinish("/")}
          disabled={isPending}
        >
          {t("goToDashboard")}
        </Button>
      </div>
      <p className="text-center text-sm">
        <button
          type="button"
          className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline disabled:opacity-50"
          onClick={() => onFinish("/learn")}
          disabled={isPending}
        >
          {t("learnBasics")}
        </button>
      </p>
    </div>
  );
}
