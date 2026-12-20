"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

/** The update-password page without a reset session: the way to a new link. */
export function ResetLinkExpired() {
  const t = useTranslations("auth");
  return (
    <Button asChild className="w-full">
      <Link href="/forgot-password">{t("requestNewLink")}</Link>
    </Button>
  );
}
