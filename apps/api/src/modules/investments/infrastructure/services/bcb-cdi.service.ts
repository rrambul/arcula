import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { CDI_ANNUAL_RATE, accumulateReturn } from "@arcula/shared-utils";
import { parseMarketRates } from "./market-rates-setting";

/**
 * BCB (Banco Central do Brasil) SGS series:
 * - 4189: CDI daily annualized rate (% p.a.) — the current-rate snapshot.
 * - 12:   CDI daily factor (% a.d.) — compounded over a holding period.
 * - 433:  IPCA monthly variation (% a.m.) — inflation over a holding period.
 *
 * Endpoints return JSON arrays: `[{ "data": "DD/MM/YYYY", "valor": "14.84" }]`.
 */
const SGS = {
  CDI_ANNUALIZED: 4189,
  CDI_DAILY: 12,
  IPCA_MONTHLY: 433,
} as const;

const BCB_CDI_URL =
  "https://api.bcb.gov.br/dados/serie/bcdata.sgs.4189/dados/ultimos/1?formato=json";

/** The `date` of a rate that is the built-in `CDI_ANNUAL_RATE`, not one BCB published. */
export const BUILT_IN_RATE_DATE = "fallback";

/** Cache TTL for the current-rate snapshot: 1 hour. */
const CACHE_TTL_MS = 60 * 60 * 1000;
/** Cache TTL for a holding-period series accumulation: 6 hours. */
const RANGE_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

interface CachedRate {
  rate: number;
  date: string;
  fetchedAt: number;
}

interface CachedRange {
  accumulated: number;
  days: number;
  fetchedAt: number;
}

/** Accumulated periodic return over a holding period, with its length in days. */
export interface AccumulatedSeries {
  /** Compounded return over the period as a decimal (0.12 = 12%). */
  accumulated: number;
  /** Calendar days in the period (actual/365 annualization basis). */
  days: number;
  /** False when served from a stale cache after a fetch failure. */
  isLive: boolean;
}

function ddmmyyyy(d: Date): string {
  const day = String(d.getUTCDate()).padStart(2, "0");
  const mon = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${day}/${mon}/${d.getUTCFullYear()}`;
}

const BUILT_IN_RATE = { rate: CDI_ANNUAL_RATE, date: BUILT_IN_RATE_DATE, isLive: false };

@Injectable()
export class BcbCdiService {
  private readonly logger = new Logger(BcbCdiService.name);
  private cache: CachedRate | null = null;
  private readonly rangeCache = new Map<string, CachedRange>();
  /** False with `MARKET_RATES=off`: no request to BCB, ever. */
  private readonly enabled: boolean;

  constructor(config: ConfigService) {
    this.enabled = parseMarketRates(config.get<string>("MARKET_RATES"));
    if (!this.enabled) {
      this.logger.log("MARKET_RATES=off: no market-rate lookups; using the built-in CDI rate");
    }
  }

  /**
   * Returns the current annual CDI rate as a decimal (e.g. 0.1484 for 14.84%).
   * Fetches from BCB API with 1-hour cache. Falls back to the hardcoded
   * CDI_ANNUAL_RATE constant if the API is unreachable or `MARKET_RATES=off`.
   */
  async getCurrentRate(): Promise<{ rate: number; date: string; isLive: boolean }> {
    if (!this.enabled) return { ...BUILT_IN_RATE };

    if (this.cache && Date.now() - this.cache.fetchedAt < CACHE_TTL_MS) {
      return { rate: this.cache.rate, date: this.cache.date, isLive: true };
    }

    try {
      const response = await fetch(BCB_CDI_URL, {
        signal: AbortSignal.timeout(5000),
      });

      if (!response.ok) {
        throw new Error(`BCB API returned ${response.status}`);
      }

      const data = (await response.json()) as Array<{ data: string; valor: string }>;
      const entry = data[0];

      if (!entry || !entry.valor) {
        throw new Error("BCB API returned empty data");
      }

      const ratePercent = parseFloat(entry.valor);
      const rateDecimal = ratePercent / 100;

      this.cache = {
        rate: rateDecimal,
        date: entry.data,
        fetchedAt: Date.now(),
      };

      this.logger.log(`CDI rate updated: ${ratePercent}% p.a. (date: ${entry.data})`);

      return { rate: rateDecimal, date: entry.data, isLive: true };
    } catch (error) {
      this.logger.warn(
        `Failed to fetch CDI rate from BCB, using fallback: ${(error as Error).message}`,
      );

      // If we have a stale cache, prefer it over the hardcoded constant
      if (this.cache) {
        return { rate: this.cache.rate, date: this.cache.date, isLive: false };
      }

      return { ...BUILT_IN_RATE };
    }
  }

  /**
   * Compounds a BCB SGS series over `[start, end]` into a holding-period return.
   * 6-hour cache per (series, range). Returns `null` when the series is empty or
   * the API is unreachable and no cache exists, so callers can degrade gracefully;
   * always `null` with `MARKET_RATES=off`.
   */
  async getAccumulated(
    seriesId: number,
    start: Date,
    end: Date,
  ): Promise<AccumulatedSeries | null> {
    if (!this.enabled) return null;

    const days = Math.max(0, Math.round((end.getTime() - start.getTime()) / 86_400_000));
    const key = `${seriesId}:${ddmmyyyy(start)}:${ddmmyyyy(end)}`;
    const cached = this.rangeCache.get(key);
    if (cached && Date.now() - cached.fetchedAt < RANGE_CACHE_TTL_MS) {
      return { accumulated: cached.accumulated, days: cached.days, isLive: true };
    }

    try {
      const url =
        `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${seriesId}/dados` +
        `?formato=json&dataInicial=${ddmmyyyy(start)}&dataFinal=${ddmmyyyy(end)}`;
      const response = await fetch(url, { signal: AbortSignal.timeout(8000) });

      if (!response.ok) {
        throw new Error(`BCB SGS ${seriesId} returned ${response.status}`);
      }

      const rows = (await response.json()) as Array<{ data: string; valor: string }>;
      const values = rows.map((r) => parseFloat(r.valor)).filter((v) => Number.isFinite(v));

      if (values.length === 0) {
        throw new Error(`BCB SGS ${seriesId} returned no data for the range`);
      }

      const accumulated = accumulateReturn(values);
      this.rangeCache.set(key, { accumulated, days, fetchedAt: Date.now() });
      return { accumulated, days, isLive: true };
    } catch (error) {
      this.logger.warn(`Failed to fetch BCB series ${seriesId}: ${(error as Error).message}`);
      if (cached) {
        return { accumulated: cached.accumulated, days: cached.days, isLive: false };
      }
      return null;
    }
  }

  /** CDI accumulated over a holding period (daily series 12). */
  getCdiAccumulated(start: Date, end: Date): Promise<AccumulatedSeries | null> {
    return this.getAccumulated(SGS.CDI_DAILY, start, end);
  }

  /** IPCA inflation accumulated over a holding period (monthly series 433). */
  getIpcaAccumulated(start: Date, end: Date): Promise<AccumulatedSeries | null> {
    return this.getAccumulated(SGS.IPCA_MONTHLY, start, end);
  }
}
