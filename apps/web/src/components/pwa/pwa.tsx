"use client";

import { useServiceWorker } from "@/lib/pwa/use-service-worker";
import { InstallBanner } from "./install-banner";
import { InstallStepsHint } from "./install-steps-hint";
import { OfflineBanner } from "./offline-banner";
import { UpdatePrompt } from "./update-prompt";

/**
 * The app's PWA layer: registers the service worker, offers a waiting update,
 * shows how to install (the browser prompt, or the manual steps where there is none) and says
 * when the screen shows offline data. One notice at a time: an update first.
 */
export function Pwa() {
  const { updateReady, applyUpdate } = useServiceWorker();
  return (
    <>
      <OfflineBanner />
      {updateReady ? (
        <UpdatePrompt onReload={applyUpdate} />
      ) : (
        <>
          <InstallBanner />
          <InstallStepsHint />
        </>
      )}
    </>
  );
}
