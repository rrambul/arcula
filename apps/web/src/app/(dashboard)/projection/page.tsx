"use client";

import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/ui/page-header";
import { ProjectionView } from "@/features/projection";

export default function ProjectionPage() {
  const t = useTranslations("projection");
  return (
    <div className="motion-stagger space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        guide="projection"
        descriptionClassName="hidden sm:block"
      />
      <ProjectionView />
    </div>
  );
}
