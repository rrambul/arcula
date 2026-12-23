import type { INestApplication } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { SchedulerRegistry } from "@nestjs/schedule";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { prisma } from "./database";

/**
 * The real AppModule over HTTP on the throwaway database, with the real auth
 * guard, cookies and rate limits, and every outside service off. Import this
 * module before the app: it sets the environment ConfigModule reads.
 */

const testUrl = process.env.INTEGRATION_DATABASE_URL!;
Object.assign(process.env, {
  DATABASE_URL: testUrl,
  DIRECT_URL: testUrl,
  AUTH_SECRET: "integration-test-secret-that-is-long-enough",
  APP_URL: "http://localhost:3000",
  SMTP_URL: "",
  AI_PROVIDER: "",
  ANTHROPIC_API_KEY: "",
  GOOGLE_CLIENT_ID: "",
  GOOGLE_CLIENT_SECRET: "",
  GOOGLE_REDIRECT_URI: "",
  GOOGLE_TOKEN_ENCRYPTION_KEY: "",
  BACKUP_ENCRYPTION_KEY: "",
  MARKET_RATES: "off",
  SENTRY_DSN: "",
});

let app: INestApplication | undefined;
let readSetupCode: (() => string) | undefined;
let ipCounter = 0;

export async function bootHttpApp(): Promise<void> {
  const { AppModule } = await import("../../src/app.module");
  const { applyGlobalMiddleware } = await import("../../src/app.setup");
  const { SetupCode } = await import("../../src/modules/auth/application/setup-code");
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- Nest declares its options bag as a class but takes a plain object
  const nestApp = moduleRef.createNestApplication<NestExpressApplication>({
    logger: false,
    bodyParser: false,
  });
  applyGlobalMiddleware(nestApp, { trustProxyHops: 1 });
  app = nestApp;
  readSetupCode = () => nestApp.get(SetupCode).current();
  await nestApp.init();
  for (const job of nestApp.get(SchedulerRegistry).getCronJobs().values()) void job.stop();
}

export async function closeHttpApp(): Promise<void> {
  await app?.close();
  await prisma.$disconnect();
}

/**
 * Each call comes from a new client address (the app trusts one proxy hop),
 * so one test's login attempts never use up another test's limit.
 */
export function client(ip = `10.0.${Math.floor(++ipCounter / 250)}.${ipCounter % 250}`) {
  if (!app) throw new Error("The app did not boot");
  const server = app.getHttpServer();
  return {
    get: (path: string) => request(server).get(`/api${path}`).set("X-Forwarded-For", ip),
    post: (path: string) => request(server).post(`/api${path}`).set("X-Forwarded-For", ip),
    patch: (path: string) => request(server).patch(`/api${path}`).set("X-Forwarded-For", ip),
    delete: (path: string) => request(server).delete(`/api${path}`).set("X-Forwarded-For", ip),
  };
}

/** The refresh cookie's value from a response, or undefined when it was cleared. */
export function refreshCookie(res: request.Response): string | undefined {
  const header = res.headers["set-cookie"] as unknown as string[] | undefined;
  const cookie = header?.find((c) => c.startsWith("arcula_refresh="));
  const value = cookie?.split(";")[0]?.slice("arcula_refresh=".length);
  return value || undefined;
}

export const ADMIN = {
  email: "admin@home.test",
  password: "correct horse battery",
  displayName: "Ana",
};

/**
 * The one-time code first-run setup asks for, read from the booted app (a real
 * install prints it to the log). A new one is made after each setup.
 */
export function setupCode(): string {
  if (!readSetupCode) throw new Error("The app did not boot");
  return readSetupCode();
}

/** Runs first-run setup; returns the admin's access token and refresh cookie. */
export async function setupAdmin() {
  const res = await client()
    .post("/auth/setup")
    .send({ ...ADMIN, setupCode: setupCode() });
  if (res.status !== 201) throw new Error(`Setup answered ${res.status}`);
  return { accessToken: res.body.accessToken as string, refresh: refreshCookie(res)! };
}
