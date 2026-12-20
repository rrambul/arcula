// See landing-page.tsx for why the icons come from the SSR build and state their own weight.
import { IconSearch, IconSparklesFilled } from "@tabler/icons-react";
import type { LandingTranslate } from "./landing-content";

/* ─── AI chat preview ────────────────────────────────────── */

/** A one-exchange sample of the assistant, anchoring the AI section. */
export function LandingChatPreview({ t }: { t: LandingTranslate }) {
  return (
    <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-xl shadow-primary/5">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <IconSparklesFilled className="h-4 w-4" />
        </span>
        <span className="text-sm font-semibold">Arcula</span>
      </div>
      <div className="space-y-3 p-4">
        <div className="flex justify-end">
          <p className="max-w-[80%] rounded-2xl rounded-br-sm bg-primary px-3.5 py-2 text-sm text-primary-foreground">
            {t("aiChatQ")}
          </p>
        </div>
        <div className="flex justify-start">
          <p className="max-w-[85%] rounded-2xl rounded-bl-sm bg-muted px-3.5 py-2 text-sm text-foreground">
            {t("aiChatA")}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 border-t border-border px-4 py-3">
        <IconSearch className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm text-muted-foreground">{t("aiChatHint")}</span>
      </div>
    </div>
  );
}
