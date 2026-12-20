import * as Sentry from "@sentry/nestjs";
import { nodeProfilingIntegration } from "@sentry/profiling-node";

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV ?? "development",
  enabled: !!process.env.SENTRY_DSN,
  integrations: [nodeProfilingIntegration()],
  tracesSampleRate: 0.2,
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- the replacement (profileSessionSampleRate + profileLifecycle) samples per session, not per transaction; switching is a separate observability decision
  profilesSampleRate: 0.1,
});
