"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { IconCircleCheckFilled } from "@tabler/icons-react";
import { AssistantAvatar } from "@/components/ui/assistant-avatar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/responsive-dialog";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics";
import { GUIDES } from "./guide-content";
import { useTour } from "./tour";

interface FeatureGuideDialogProps {
  guideKey: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function FeatureGuideDialog({ guideKey, open, onOpenChange }: FeatureGuideDialogProps) {
  const t = useTranslations("guides");
  const locale = useLocale();
  const router = useRouter();
  const { startTour } = useTour();

  const entry = GUIDES[guideKey];
  if (!entry) return null;

  const c = locale.startsWith("pt") ? entry.pt : entry.en;
  const { tour, tryIt } = entry;

  function handleTakeTour() {
    if (!tour) return;
    track("guide_tour_started", { feature: guideKey, tour: guideKey, source: "dialog" });
    startTour(tour);
    onOpenChange(false);
  }

  function handleTryIt() {
    if (!tryIt) return;
    track("guide_try_it", { feature: guideKey });
    router.push(tryIt.href);
    onOpenChange(false);
  }

  function handleAsk(question: string) {
    track("guide_ask_assistant", { feature: guideKey, question });
    router.push(`/chat?ask=${encodeURIComponent(question)}`);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{c.title}</DialogTitle>
          <DialogDescription>{c.purpose}</DialogDescription>
        </DialogHeader>

        <div className="space-y-5 text-sm">
          <section>
            <h3 className="mb-2 font-medium text-foreground">{t("whatYouCanDo")}</h3>
            <ul className="space-y-2">
              {c.keyActions.map((action, i) => (
                <li key={i} className="flex items-start gap-2">
                  <IconCircleCheckFilled className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span className="text-muted-foreground">{action}</span>
                </li>
              ))}
            </ul>
          </section>

          {c.tips && c.tips.length > 0 && (
            <section className="rounded-lg bg-muted/60 p-3">
              <h3 className="mb-2 font-medium text-foreground">{t("tips")}</h3>
              <ul className="space-y-1.5">
                {c.tips.map((tip, i) => (
                  <li key={i} className="text-muted-foreground">
                    {tip}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {c.faqs && c.faqs.length > 0 && (
            <section>
              <h3 className="mb-2 font-medium text-foreground">{t("faq")}</h3>
              <dl className="space-y-3">
                {c.faqs.map((faq, i) => (
                  <div key={i}>
                    <dt className="font-medium text-foreground">{faq.q}</dt>
                    <dd className="mt-0.5 text-muted-foreground">{faq.a}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {c.suggestedQuestions && c.suggestedQuestions.length > 0 && (
            <section>
              <h3 className="mb-2 flex items-center gap-1.5 font-medium text-foreground">
                <AssistantAvatar size={22} />
                {t("askAssistant")}
              </h3>
              <div role="group" aria-label={t("askAssistant")} className="flex flex-wrap gap-2">
                {c.suggestedQuestions.map((question) => (
                  <button
                    key={question}
                    type="button"
                    onClick={() => handleAsk(question)}
                    className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted"
                  >
                    {question}
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        {(entry.tryIt || entry.tour) && (
          <DialogFooter>
            {entry.tour && (
              <Button variant="outline" onClick={handleTakeTour}>
                {t("replayTour")}
              </Button>
            )}
            {entry.tryIt && <Button onClick={handleTryIt}>{c.tryItLabel}</Button>}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
