import { useFormatter, useTranslations } from "next-intl";
// Tabler icons render to plain markup with no client code, so using icons here
// doesn't drag the page into the client bundle.
import {
  IconArrowRight,
  IconChartPie,
  IconCreditCard,
  IconPigMoney,
  IconReceipt,
  IconShoppingBag,
  IconTrendingUp,
  IconUpload,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Logo, LogoMark } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { AI_FEATURES, BRAZIL, FAQ_NUMBERS, PRIVACY } from "./landing-content";
import { LandingSectionHeader } from "./landing-section-header";
import { LandingTourCard } from "./landing-tour-card";
import { LandingFeatureItem } from "./landing-feature-item";
import { LandingFeatureRow } from "./landing-feature-row";
import { LandingFaqItem } from "./landing-faq-item";
import { LandingPlanCard } from "./landing-plan-card";
import { LandingProductPreview } from "./landing-product-preview";
import { LandingChatPreview } from "./landing-chat-preview";
import {
  CardFragment,
  ImportFragment,
  InvestFragment,
  ProgressFragment,
  TransactionsFragment,
  WishlistFragment,
} from "./landing-tour-fragments";

export { FAQ_NUMBERS } from "./landing-content";

/**
 * Public marketing page. Deliberately a Server Component — the only client
 * islands are the theme toggle and the logo, so a first-time visitor downloads
 * almost no JavaScript. Keep it that way: no hooks, no event handlers.
 *
 * Every internal destination is a plain `<a>`, never `next/link`. This route
 * runs on a trimmed message catalog (see `lib/route-shell.ts`), and a
 * client-side navigation would carry that trimmed catalog into the destination
 * — the root layout is shared, so React never re-renders it and the full
 * catalog never arrives. Sign-in and sign-up then render raw keys like
 * `auth.signIn`. A full page load is the correct marketing → app transition
 * anyway; it hands the app shell a fresh document.
 */
export function LandingPage() {
  const t = useTranslations("landing");
  const tl = useTranslations("legal");
  const format = useFormatter();
  const percent = (share: number) => format.number(share, { style: "percent" });
  const year = new Date().getFullYear();

  return (
    <div className="bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground focus:shadow-lg"
      >
        {t("skipToContent")}
      </a>

      {/* ── Header ─────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3.5 sm:px-5">
          {/* On a phone the logo, theme toggle, sign-in and sign-up share one row:
              the Beta badge steps aside below `sm` so "Get started" isn't cut off
              at 360px (the Beta notice is in the app itself). */}
          <Logo badgeClassName="hidden sm:inline" />
          <nav className="hidden items-center gap-6 text-sm font-medium text-muted-foreground md:flex">
            <a href="#how" className="transition-colors hover:text-foreground">
              {t("navSteps")}
            </a>
            <a href="#tour" className="transition-colors hover:text-foreground">
              {t("navTour")}
            </a>
            <a href="#ai" className="transition-colors hover:text-foreground">
              {t("navAi")}
            </a>
            <a href="#pricing" className="transition-colors hover:text-foreground">
              {t("navPricing")}
            </a>
          </nav>
          {/* Sign-in shows at every width: a returning visitor on a phone should
              not have to scroll to the footer to find it. */}
          <div className="flex items-center gap-1 sm:gap-2">
            {/* Under 360px even that doesn't fit: the theme follows the system there. */}
            <ThemeToggle collapsed className="max-[359px]:hidden" />
            <Button asChild variant="ghost" className="h-9 px-2.5 sm:h-10 sm:px-4">
              <a href="/login">{t("navSignIn")}</a>
            </Button>
            <Button asChild className="h-9 px-2.5 sm:h-10 sm:px-4">
              <a href="/signup">{t("navGetStarted")}</a>
            </Button>
          </div>
        </div>
      </header>

      <main id="main-content">
        {/* ── Hero ─────────────────────────────────────────── */}
        <section className="relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-48 left-1/2 h-[540px] w-[860px] -translate-x-1/2 rounded-full bg-primary/15 blur-[130px]"
          />
          <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 py-16 sm:py-24 lg:grid-cols-2">
            <div className="motion-stagger">
              <h1 className="font-display text-5xl font-semibold leading-[1.04] tracking-tight sm:text-6xl">
                {t("heroTitlePre")}{" "}
                <span className="italic text-primary">{t("heroTitleEmphasis")}</span>
                <br />
                {t("heroTitlePost")}
              </h1>
              <p className="mt-5 max-w-md text-lg leading-relaxed text-muted-foreground">
                {t("heroSubtitle")}
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Button asChild size="lg">
                  <a href="/signup">
                    {t("heroCtaPrimary")}
                    <IconArrowRight className="ml-1.5 h-4 w-4" stroke={2.5} />
                  </a>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <a href="#how">{t("heroCtaSecondary")}</a>
                </Button>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">{t("heroNote")}</p>
            </div>

            <div className="animate-fade-up">
              <LandingProductPreview t={t} />
            </div>
          </div>
        </section>

        {/* ── How it works ─────────────────────────────────── */}
        <section id="how" className="scroll-mt-24 border-y border-border bg-card/40 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-5">
            <LandingSectionHeader
              eyebrow={t("stepsEyebrow")}
              title={t("stepsTitle")}
              subtitle={t("stepsSubtitle")}
            />
            <ol className="mt-12 grid gap-x-8 gap-y-8 md:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <li key={n} className="border-t border-border pt-5">
                  {/* The list already says the order; the number is for the eye. */}
                  <span
                    aria-hidden
                    className="font-display block text-2xl font-semibold leading-none tracking-tight text-primary"
                  >
                    {n}
                  </span>
                  <h3 className="mt-3 font-semibold">{t(`step${n}Title`)}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {t(`step${n}Desc`)}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── Tour: everything in one place ────────────────── */}
        <section id="tour" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-20 sm:py-24">
          <LandingSectionHeader
            eyebrow={t("tourEyebrow")}
            title={t("tourTitle")}
            subtitle={t("tourSubtitle")}
          />

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <LandingTourCard
              className="sm:col-span-2 lg:col-span-2"
              Icon={IconReceipt}
              title={t("tourTxTitle")}
              desc={t("tourTxDesc")}
            >
              <TransactionsFragment t={t} />
            </LandingTourCard>

            <LandingTourCard
              Icon={IconCreditCard}
              title={t("tourCardsTitle")}
              desc={t("tourCardsDesc")}
            >
              <CardFragment t={t} />
            </LandingTourCard>

            <LandingTourCard
              Icon={IconChartPie}
              title={t("tourBudgetTitle")}
              desc={t("tourBudgetDesc")}
            >
              <ProgressFragment
                label={t("tourBudgetLabel")}
                value={72}
                valueLabel={percent(0.72)}
                caption="R$ 720 / R$ 1.000"
              />
            </LandingTourCard>

            <LandingTourCard
              Icon={IconPigMoney}
              title={t("tourGoalsTitle")}
              desc={t("tourGoalsDesc")}
            >
              <ProgressFragment
                label={t("tourGoalsLabel")}
                value={64}
                valueLabel={percent(0.64)}
                caption="R$ 6.400 / R$ 10.000"
              />
            </LandingTourCard>

            <LandingTourCard
              Icon={IconShoppingBag}
              title={t("tourWishlistTitle")}
              desc={t("tourWishlistDesc")}
            >
              <WishlistFragment t={t} />
            </LandingTourCard>

            <LandingTourCard
              className="sm:col-span-2 lg:col-span-2"
              Icon={IconTrendingUp}
              title={t("tourInvestTitle")}
              desc={t("tourInvestDesc")}
            >
              <InvestFragment t={t} />
            </LandingTourCard>

            <LandingTourCard
              Icon={IconUpload}
              title={t("tourImportTitle")}
              desc={t("tourImportDesc")}
            >
              <ImportFragment t={t} />
            </LandingTourCard>
          </div>

          {/* Built for Brazil: part of the tour, not a section of its own. */}
          <div className="mt-16">
            <h3 className="font-display text-balance text-2xl font-semibold tracking-tight sm:text-3xl">
              {t("brazilTitle")}
            </h3>
            <p className="mt-2 max-w-2xl text-pretty text-muted-foreground">
              {t("brazilSubtitle")}
            </p>
            <div className="mt-8 grid gap-x-8 gap-y-6 sm:grid-cols-3">
              {BRAZIL.map(({ Icon, key }) => (
                <LandingFeatureItem
                  key={key}
                  Icon={Icon}
                  title={t(`${key}Title`)}
                  desc={t(`${key}Desc`)}
                />
              ))}
            </div>
          </div>
        </section>

        {/* ── AI co-pilot spotlight (the signature) ────────── */}
        <section
          id="ai"
          className="relative scroll-mt-24 overflow-hidden border-y border-border bg-card/40 py-20 sm:py-24"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-0 h-[420px] w-[680px] -translate-x-1/2 rounded-full bg-primary/10 blur-[120px]"
          />
          <div className="relative mx-auto max-w-6xl px-5">
            <LandingSectionHeader
              eyebrow={t("aiEyebrow")}
              title={
                <>
                  {t("aiTitlePre")}{" "}
                  <span className="italic text-primary">{t("aiTitleEmphasis")}</span>
                </>
              }
              subtitle={t("aiSubtitle")}
            />

            {/* The chat sample anchors the section while the eight capabilities
                scroll past it, instead of a flat wall of equal cards. */}
            <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:items-start">
              <div className="lg:sticky lg:top-24">
                <LandingChatPreview t={t} />
              </div>
              <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
                {AI_FEATURES.map(({ Icon, key }) => (
                  <LandingFeatureRow
                    key={key}
                    Icon={Icon}
                    title={t(`${key}Title`)}
                    desc={t(`${key}Desc`)}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ── Privacy & control ────────────────────────────── */}
        <section className="mx-auto max-w-6xl px-5 py-20 sm:py-24">
          <LandingSectionHeader title={t("privacyTitle")} subtitle={t("privacySubtitle")} />
          <div className="mt-12 grid gap-x-8 gap-y-6 sm:grid-cols-3">
            {PRIVACY.map(({ Icon, key }) => (
              <LandingFeatureItem
                key={key}
                Icon={Icon}
                title={t(`${key}Title`)}
                desc={t(`${key}Desc`)}
              />
            ))}
          </div>
        </section>

        {/* ── Pricing ──────────────────────────────────────── */}
        <section id="pricing" className="scroll-mt-24 border-y border-border bg-card/40">
          <div className="mx-auto max-w-5xl px-5 py-20 sm:py-24">
            <LandingSectionHeader
              eyebrow={t("pricingEyebrow")}
              title={t("pricingTitle")}
              subtitle={t("pricingSubtitle")}
            />
            <div className="mt-12 grid gap-6 sm:grid-cols-2">
              {/* Free is the highlighted plan: it is the only one you can act on. */}
              <LandingPlanCard
                highlighted
                name={t("planFreeName")}
                price={t("planFreePrice")}
                period={t("planFreePeriod")}
                tagline={t("planFreeTagline")}
                features={[t("planFreeF1"), t("planFreeF2"), t("planFreeF3")]}
                cta={t("planFreeCta")}
              />
              <LandingPlanCard
                comingSoon
                name={t("planProName")}
                price={t("planProPrice")}
                badge={t("planProBadge")}
                tagline={t("planProTagline")}
                features={[t("planProF1"), t("planProF2"), t("planProF3")]}
                cta={t("planProCta")}
                note={t("planProNote")}
              />
            </div>
          </div>
        </section>

        {/* ── FAQ ──────────────────────────────────────────── */}
        <section className="mx-auto max-w-3xl px-5 py-20 sm:py-24">
          <h2 className="font-display text-center text-3xl font-semibold tracking-tight sm:text-4xl">
            {t("faqTitle")}
          </h2>
          <div className="mt-10 divide-y divide-border rounded-2xl border border-border bg-card">
            {FAQ_NUMBERS.map((n) => (
              <LandingFaqItem key={n} question={t(`faqQ${n}`)} answer={t(`faqA${n}`)} />
            ))}
          </div>
        </section>

        {/* ── Closing CTA ──────────────────────────────────── */}
        <section className="px-5 pb-20 sm:pb-24">
          <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-700 to-emerald-800 px-8 py-16 text-center text-white">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-3xl"
            />
            <h2 className="font-display relative text-3xl font-semibold tracking-tight sm:text-4xl">
              {t("ctaTitle")}
            </h2>
            <p className="relative mx-auto mt-3 max-w-md text-white/90">{t("ctaSubtitle")}</p>
            <Button asChild size="lg" variant="secondary" className="relative mt-7">
              <a href="/signup">
                {t("ctaButton")}
                <IconArrowRight className="ml-1.5 h-4 w-4" stroke={2.5} />
              </a>
            </Button>
            <p className="relative mt-4 text-xs text-white/90">{t("ctaNote")}</p>
          </div>
        </section>
      </main>

      {/* ── Footer ───────────────────────────────────────────── */}
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-10 sm:flex-row">
          <div className="flex items-center gap-2">
            <LogoMark className="h-6 w-6" />
            <span className="font-display font-semibold">Arcula</span>
            <span className="hidden text-sm text-muted-foreground sm:inline">
              · {t("footerTagline")}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
            <a href="/login" className="transition-colors hover:text-foreground">
              {t("navSignIn")}
            </a>
            <a href="/signup" className="transition-colors hover:text-foreground">
              {t("navGetStarted")}
            </a>
            <a href="/privacy" className="transition-colors hover:text-foreground">
              {tl("privacy")}
            </a>
            <a href="/terms" className="transition-colors hover:text-foreground">
              {tl("terms")}
            </a>
          </div>
        </div>
        <p className="pb-8 text-center text-xs text-muted-foreground">
          © {year} Arcula. {t("footerRights")}
        </p>
      </footer>
    </div>
  );
}
