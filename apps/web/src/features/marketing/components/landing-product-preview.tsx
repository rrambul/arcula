// See landing-page.tsx for why the icons come from the SSR build and state their own weight.
import { IconActivity, IconCircleCheckFilled, IconSparklesFilled } from "@tabler/icons-react";
import type { LandingTranslate } from "./landing-content";

/* ─── Hero product preview ───────────────────────────────── */

/**
 * The mocked dashboard in the hero, led by the card the real dashboard leads
 * with: what you can still spend this month, per day, and whether the plan
 * holds. Below it the invested + CDI tiles, a trend and two floating AI callouts.
 */
export function LandingProductPreview({ t }: { t: LandingTranslate }) {
  return (
    <div className="relative mx-auto w-full max-w-sm">
      <div
        aria-hidden
        className="absolute -right-6 -top-6 h-28 w-28 rounded-3xl bg-primary/10 blur-2xl"
      />
      <div className="relative rounded-[28px] border border-border bg-card p-4 shadow-2xl shadow-primary/10">
        {/* Still available to spend. emerald-700 → 800 keeps white text above 4.5:1 across the gradient. */}
        <div className="rounded-3xl bg-gradient-to-br from-emerald-700 to-emerald-800 p-5 text-white">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm text-white/90">{t("previewStillToSpend")}</p>
            <span className="rounded-full bg-white/15 px-2 py-0.5 text-xs font-medium">
              {t("previewThisMonth")}
            </span>
          </div>
          <p className="font-display mt-1 text-4xl font-bold tracking-tight tabular-nums">
            R$ 1.840
          </p>
          <p className="mt-1 text-sm tabular-nums text-white/90">
            {t("previewPace", { amount: "R$ 92", days: 20 })}
          </p>
          <p className="mt-4 flex items-center gap-1.5 text-sm font-medium">
            <IconCircleCheckFilled aria-hidden className="h-4 w-4 shrink-0" />
            {t("previewOnTrack")}
          </p>
        </div>

        {/* Invested + CDI */}
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-border p-3">
            <p className="text-xs text-muted-foreground">{t("previewInvested")}</p>
            <p className="font-semibold tabular-nums">R$ 42.300</p>
          </div>
          <div className="rounded-2xl border border-border p-3">
            <p className="text-xs text-muted-foreground">{t("previewCdi")}</p>
            <p className="font-semibold tabular-nums text-primary">+ R$ 4.690</p>
          </div>
        </div>

        {/* Trend */}
        <div
          aria-hidden
          className="mt-3 flex h-24 items-end gap-1.5 rounded-2xl border border-border p-3"
        >
          {[42, 66, 50, 82, 60, 92, 72].map((h, i) => (
            <div key={i} className="flex-1 rounded-t bg-primary/70" style={{ height: `${h}%` }} />
          ))}
        </div>
      </div>

      {/* Floating: AI insight. Sits clear of the card's own header — any closer
          and it covers the label underneath. */}
      <div className="absolute -left-12 -top-16 hidden max-w-[250px] items-start gap-2 rounded-2xl border border-border bg-card p-3 shadow-xl sm:flex">
        <IconSparklesFilled className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p className="text-xs leading-snug text-foreground">{t("previewInsight")}</p>
      </div>

      {/* Floating: anomaly toast */}
      <div className="absolute -bottom-4 -right-3 hidden items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-xl sm:flex">
        <IconActivity className="h-4 w-4 shrink-0 text-amber-600" stroke={2.5} />
        <p className="text-xs font-medium leading-snug text-foreground">{t("previewAnomaly")}</p>
      </div>
    </div>
  );
}
