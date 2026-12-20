import type { NestExpressApplication } from "@nestjs/platform-express";
import helmet from "helmet";
import compression from "compression";
import cookieParser from "cookie-parser";
import { json, urlencoded } from "express";

/**
 * Applies the global HTTP middleware stack. Kept out of `main.ts` so it can be
 * exercised by integration tests without booting the full application (Prisma,
 * Sentry instrumentation, etc.).
 */
export interface GlobalMiddlewareOptions {
  /**
   * How many reverse-proxy hops sit in front of the API (Railway's edge = 1).
   * Express then takes `req.ip` from that many entries back in
   * X-Forwarded-For, so throttling and logs see the real client while a client
   * can't pick its own address by sending the header itself. `0` disables.
   */
  trustProxyHops?: number;
}

/** Parses `TRUST_PROXY_HOPS`: a non-negative integer, else the fallback (1). */
export function parseTrustProxyHops(raw: string | undefined, fallback = 1): number {
  if (raw === undefined || raw.trim() === "") return fallback;
  const hops = Number(raw);
  return Number.isInteger(hops) && hops >= 0 ? hops : fallback;
}

export function applyGlobalMiddleware(
  app: NestExpressApplication,
  corsOrigins: string[],
  options: GlobalMiddlewareOptions = {},
): void {
  const trustProxyHops = options.trustProxyHops ?? 0;
  if (trustProxyHops > 0) {
    app.set("trust proxy", trustProxyHops);
  }

  // Raise the JSON limit — receipt scans post a base64-encoded image (a few MB)
  // to /api/receipts/scan.
  app.use(json({ limit: "8mb" }));
  app.use(urlencoded({ extended: true, limit: "8mb" }));
  // The refresh token arrives in an httpOnly cookie (modules/auth).
  app.use(cookieParser());

  // gzip responses — list/summary payloads compress well and Railway's edge
  // does not compress origin responses for us.
  app.use(compression());

  app.use(helmet());

  app.enableCors({
    origin: corsOrigins,
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization"],
    exposedHeaders: ["x-request-id"],
  });

  app.setGlobalPrefix("api");
}
