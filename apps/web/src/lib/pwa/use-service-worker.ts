"use client";

import { useCallback, useEffect, useState } from "react";

/** How often an open tab asks the server for a new worker. */
const CHECK_EVERY_MS = 60 * 60 * 1000;

/**
 * Registers the service worker (production only) and reports when a new
 * version is installed and waiting. `applyUpdate` hands control to it and
 * reloads once it has taken over, so an upgraded server is never served by
 * the old app shell without the user knowing.
 */
export function useServiceWorker(): { updateReady: boolean; applyUpdate: () => void } {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const container = navigator.serviceWorker;
    let timer: ReturnType<typeof setInterval> | undefined;

    // A worker installed while another one controls the page is an update.
    const track = (worker: ServiceWorker | null) => {
      if (!worker) return;
      const check = () => {
        if (worker.state === "installed" && container.controller) setWaiting(worker);
      };
      check();
      worker.addEventListener("statechange", check);
    };

    container
      .register("/sw.js")
      .then((reg) => {
        track(reg.waiting);
        reg.addEventListener("updatefound", () => track(reg.installing));
        timer = setInterval(() => void reg.update().catch(() => undefined), CHECK_EVERY_MS);
      })
      .catch(() => undefined);

    let reloaded = false;
    const onControllerChange = () => {
      if (reloaded) return;
      reloaded = true;
      window.location.reload();
    };
    container.addEventListener("controllerchange", onControllerChange);

    return () => {
      if (timer) clearInterval(timer);
      container.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  const applyUpdate = useCallback(() => {
    waiting?.postMessage("SKIP_WAITING");
  }, [waiting]);

  return { updateReady: waiting !== null, applyUpdate };
}
