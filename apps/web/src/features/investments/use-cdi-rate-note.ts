import { useFormatter, useTranslations } from "next-intl";
import type { CdiYieldProjection } from "./api/use-investments";
import { cdiRateStatus } from "./lib/cdi-rate";

/**
 * The sentence a CDI hint adds when the rate is not today's published one: the
 * built-in rate (market-rate lookups off, or none has worked since the server
 * started), or the last fetched rate served again because the Banco Central
 * could not be reached just now. Null for a live rate.
 */
export function useCdiRateNote(
  cdi: Pick<CdiYieldProjection, "rateDate" | "isLive">,
): string | null {
  const t = useTranslations("investments");
  const format = useFormatter();
  const status = cdiRateStatus(cdi);
  if (status.kind === "builtIn") return t("cdiRateBuiltIn");
  if (status.kind === "stale") {
    const date = status.publishedOn
      ? format.dateTime(status.publishedOn, { dateStyle: "medium", timeZone: "UTC" })
      : status.rawDate;
    return t("cdiRateStale", { date });
  }
  return null;
}
