"use client";

import { ImportWizard } from "@/features/import";
import { TourAutoStart } from "@/features/guides";

export default function ImportPage() {
  return (
    <div className="space-y-6">
      <TourAutoStart tourId="import" />
      <ImportWizard />
    </div>
  );
}
