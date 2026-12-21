"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { formatCurrency, round2 } from "@arcula/shared-utils";
import { BetaBadge, LogoMark } from "@/components/ui/logo";
import { IS_BETA } from "@/lib/app-version";

/** Made-up figures for the sample on the panel: R$ 1.240 left, 15 days to go. */
const SAMPLE = { left: 1240, days: 15, spent: 1760, budget: 3000 };

/**
 * The ink panel beside the auth forms (lg+). It shows the product's one
 * idea, the dashboard's "Ainda posso gastar" figure, as a static sample in the
 * allowance card's type scale. Its colors are fixed, not theme tokens: in dark
 * mode `--primary` turns bright and its foreground near-black, and the panel
 * must read the same in both themes.
 */
export function AuthBrandPanel() {
  const tLanding = useTranslations("landing");
  const tAllowance = useTranslations("allowance");
  const t = useTranslations("auth");
  const spentPct = Math.round((SAMPLE.spent / SAMPLE.budget) * 100);

  return (
    <aside className="hidden flex-col justify-between bg-[#15171C] p-10 text-[#F7F6F3] lg:flex xl:p-14">
      <Link href="/" className="flex w-fit items-center gap-2 transition-opacity hover:opacity-90">
        <LogoMark size={28} className="[--brand-hasp:#9AA3FF]" />
        <span className="font-display text-xl font-extrabold tracking-[-0.035em]">Arcula</span>
        {IS_BETA && <BetaBadge className="bg-white/10 text-[#F7F6F3] dark:text-[#F7F6F3]" />}
      </Link>

      <div className="max-w-md">
        <p className="font-display text-4xl font-semibold leading-[1.1] tracking-tight xl:text-5xl">
          {tLanding("heroTitleLine1")}{" "}
          <span className="text-[#C3C8FF]">{tLanding("heroTitleLine2")}</span>
        </p>

        <div aria-hidden className="mt-10 rounded-2xl border border-white/15 bg-white/5 p-6">
          <p className="text-sm font-medium text-white/70">{tAllowance("title")}</p>
          <p className="font-display mt-2 text-5xl font-bold tracking-tight tabular-nums">
            {formatCurrency(SAMPLE.left)}
          </p>
          <p className="mt-2 text-sm text-white/80">
            {tAllowance("pace", {
              amount: formatCurrency(round2(SAMPLE.left / SAMPLE.days)),
              days: SAMPLE.days,
            })}
          </p>
          <div className="mt-5 flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/15">
              <div className="h-full rounded-full bg-[#9AA3FF]" style={{ width: `${spentPct}%` }} />
            </div>
            <span className="shrink-0 text-xs tabular-nums text-white/70">
              {tAllowance("spentOf", {
                spent: formatCurrency(SAMPLE.spent),
                budget: formatCurrency(SAMPLE.budget),
              })}
            </span>
          </div>
        </div>

        <p className="mt-6 text-pretty text-white/80">{t("panelCaption")}</p>
      </div>

      <p className="text-sm text-white/70">{tLanding("footerTagline")}</p>
    </aside>
  );
}
