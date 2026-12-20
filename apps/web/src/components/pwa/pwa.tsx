"use client";

import { useServiceWorker } from "@/lib/pwa/use-service-worker";
import { InstallBanner } from "./install-banner";
import { IosInstallHint } from "./ios-install-hint";
import { OfflineBanner } from "./offline-banner";
import { UpdatePrompt } from "./update-prompt";

/**
 * The app's PWA layer: registers the service worker, offers a waiting update,
 * shows how to install (the browser prompt, or iOS's manual steps) and says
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
          <IosInstallHint />
        </>
      )}
    </>
  );
}
