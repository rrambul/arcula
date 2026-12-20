// See landing-page.tsx for why the icons come from the SSR build and state their own weight.
import { IconCreditCard, IconUpload, IconSparklesFilled } from "@tabler/icons-react";
import type { LandingTranslate } from "./landing-content";

/* ─── Tour fragments (illustrative product UI) ───────────── */

/**
 * The tiny mock-ups inside each tour card. They are illustrations, not
 * components of the product, so they live together here. They sit on a muted
 * tint, not a second bordered box, so a tour card never reads as a card in a card.
 */

export function TransactionsFragment({ t }: { t: LandingTranslate }) {
  const rows = [
    { label: t("tourTxRow1"), tag: t("tourTxTagFood"), amount: "- R$ 12,90", positive: false },
    { label: t("tourTxRow2"), tag: t("tourTxTagFixed"), amount: "+ R$ 8.500", positive: true },
  ];
  return (
    <div className="space-y-2">
      {rows.map((r) => (
        <div key={r.label} className="flex items-center gap-3 rounded-xl bg-muted/60 px-3 py-2.5">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${r.positive ? "bg-primary" : "bg-muted-foreground/50"}`}
          />
          <span className="text-sm font-medium">{r.label}</span>
          <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">
            {r.tag}
          </span>
          <span
            className={`ml-auto text-sm font-semibold tabular-nums ${r.positive ? "text-primary" : "text-foreground"}`}
          >
            {r.amount}
          </span>
        </div>
      ))}
    </div>
  );
}

export function CardFragment({ t }: { t: LandingTranslate }) {
  return (
    <div className="rounded-2xl bg-gradient-to-br from-emerald-800 to-emerald-950 p-4 text-emerald-50">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">{t("tourCardsName")}</span>
        <IconCreditCard className="h-4 w-4 text-emerald-200" />
      </div>
      <div className="mt-5 flex items-end justify-between">
        <span className="text-xs text-emerald-200">{t("tourCardsItem")}</span>
        <span className="rounded-full bg-white/15 px-2 py-0.5 text-xs font-semibold tabular-nums">
          3 / 12
        </span>
      </div>
    </div>
  );
}

export function ProgressFragment({
  label,
  value,
  valueLabel,
  caption,
}: {
  label: string;
  /** 0–100, the bar's width. */
  value: number;
  /** The same share as the locale writes it ("72%", "72 %"). */
  valueLabel: string;
  caption: string;
}) {
  return (
    <div className="rounded-xl bg-muted/60 p-3">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="font-semibold tabular-nums text-primary">{valueLabel}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-background">
        <div className="h-full rounded-full bg-primary" style={{ width: `${value}%` }} />
      </div>
      <p className="mt-2 text-xs tabular-nums text-muted-foreground">{caption}</p>
    </div>
  );
}

export function WishlistFragment({ t }: { t: LandingTranslate }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-muted/60 px-3 py-2.5">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-foreground">
        1
      </span>
      <span className="text-sm font-medium">{t("tourWishlistItem")}</span>
      <span className="ml-auto text-sm font-semibold tabular-nums">R$ 14.000</span>
    </div>
  );
}

export function InvestFragment({ t }: { t: LandingTranslate }) {
  return (
    <div className="flex items-center gap-4 rounded-xl bg-muted/60 p-4">
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{t("previewInvested")}</p>
        <p className="font-semibold tabular-nums">R$ 42.300</p>
        <p className="mt-1 text-xs text-muted-foreground">{t("tourInvestProjected")}</p>
        <p className="text-sm font-semibold tabular-nums text-primary">+ R$ 4.690</p>
      </div>
      <Sparkline className="ml-auto h-12 w-24 text-primary" />
    </div>
  );
}

export function ImportFragment({ t }: { t: LandingTranslate }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 rounded-xl bg-muted/60 px-3 py-2">
        <IconUpload className="h-4 w-4 text-primary" stroke={2.5} />
        <span className="text-xs font-medium text-muted-foreground">{t("tourImportReading")}</span>
        <IconSparklesFilled className="ml-auto h-3.5 w-3.5 text-primary" />
      </div>
      <div className="flex items-center gap-2 rounded-xl bg-muted/60 px-3 py-2">
        <span className="text-sm font-medium">Uber</span>
        <span className="ml-auto rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">
          {t("tourImportCategory")}
        </span>
      </div>
    </div>
  );
}

function Sparkline({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 40" fill="none" className={className} aria-hidden="true">
      <polyline
        points="4,32 20,24 36,27 52,14 68,18 92,4"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="92" cy="4" r="3" fill="currentColor" />
    </svg>
  );
}
