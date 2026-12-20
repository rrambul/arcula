"use client";

import { useFormatter, useTranslations } from "next-intl";
import { IconDeviceDesktop as Desktop, IconDeviceMobile as Phone } from "@tabler/icons-react";
import type { SessionInfo } from "@arcula/shared-types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { deviceParts } from "../lib/devices";

const PHONES = new Set(["iPhone", "Android"]);

/** One signed-in device: what it is, when it was last used, and a way to sign it out. */
export function SettingsDeviceRow({
  session,
  onSignOut,
  isSigningOut,
}: {
  session: SessionInfo;
  onSignOut: (session: SessionInfo) => void;
  isSigningOut: boolean;
}) {
  const t = useTranslations("settings");
  const format = useFormatter();
  const { browser, os } = deviceParts(session.userAgent);
  const label =
    browser && os ? t("deviceOn", { browser, os }) : (browser ?? os ?? t("unknownDevice"));
  const DeviceIcon = os && PHONES.has(os) ? Phone : Desktop;

  return (
    <li className="flex items-center gap-3 py-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <DeviceIcon aria-hidden className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
          <span className="truncate">{label}</span>
          {session.current && <Badge variant="success">{t("thisDevice")}</Badge>}
        </p>
        <p className="text-xs text-muted-foreground">
          {t("lastActive", {
            time: format.dateTime(new Date(session.lastActiveAt), {
              dateStyle: "medium",
              timeStyle: "short",
            }),
          })}
        </p>
      </div>
      {!session.current && (
        <Button
          variant="outline"
          size="sm"
          className="shrink-0"
          disabled={isSigningOut}
          onClick={() => onSignOut(session)}
          aria-label={t("signOutDeviceLabel", { device: label })}
        >
          {isSigningOut ? t("signingOutDevice") : t("signOutDevice")}
        </Button>
      )}
    </li>
  );
}
