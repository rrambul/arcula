"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";

/** Marks the admin's own row. */
export function YouBadge() {
  const t = useTranslations("admin");
  return <Badge variant="success">{t("you")}</Badge>;
}
