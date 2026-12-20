"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/ui/page-header";
import { ChangelogList, useUnseenChangelog } from "@/features/changelog";

export default function ChangelogPage() {
  const t = useTranslations("changelog");
  const { markSeen } = useUnseenChangelog();

  // Opening the changelog clears the sidebar "new updates" badge.
  useEffect(() => {
    markSeen();
  }, [markSeen]);

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />
      <ChangelogList />
    </div>
  );
}
