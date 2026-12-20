"use client";

import { useTranslations } from "next-intl";
import { AssistantAvatar } from "@/components/ui/assistant-avatar";

/** The empty conversation: who the assistant is and three questions to start with. */
export function ChatIntro({
  onAsk,
  disabled,
}: {
  onAsk: (question: string) => void;
  disabled: boolean;
}) {
  const t = useTranslations("chat");
  const suggestions = [t("suggestion1"), t("suggestion2"), t("suggestion3")];

  return (
    <div className="motion-stagger flex h-full flex-col items-center justify-center gap-3 text-center">
      <AssistantAvatar expression="happy" size={64} title={t("assistantName")} />
      <h2 className="font-display text-lg font-semibold text-foreground">{t("assistantName")}</h2>
      <p className="max-w-sm text-pretty text-sm text-muted-foreground">{t("assistantIntro")}</p>
      <div className="flex flex-wrap justify-center gap-2">
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onAsk(s)}
            disabled={disabled}
            className="min-h-11 rounded-full border border-border px-4 py-2 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 sm:min-h-9 sm:px-3 sm:py-1.5"
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
