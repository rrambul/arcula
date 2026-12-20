import { APP_VERSION } from "@/lib/app-version";
import { serviceWorkerSource } from "@/lib/pwa/service-worker-source";

/** The service worker, versioned with the app so each release installs a new one. */
export function GET() {
  return new Response(serviceWorkerSource(APP_VERSION), {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      // The browser must check for a new worker on every load.
      "Cache-Control": "no-cache",
      "Service-Worker-Allowed": "/",
    },
  });
}
