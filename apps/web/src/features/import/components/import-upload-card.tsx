"use client";

import { useTranslations } from "next-intl";
import type { CreditCard } from "@arcula/shared-types";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { TARGET_NEW, TARGET_NONE } from "../lib/import-wizard";
import { ImportSteps } from "./import-steps";
import { ImportFileDrop } from "./import-file-drop";
import { ImportAnalyzing } from "./import-analyzing";

/** The first step: pick the file and where it goes, then analyze it. */
export function ImportUploadCard({
  fileName,
  maxMb,
  onFile,
  target,
  onTargetChange,
  cards,
  canAnalyze,
  isAnalyzing,
  onAnalyze,
}: {
  fileName: string;
  maxMb: number;
  onFile: (file: File) => boolean;
  target: string;
  onTargetChange: (target: string) => void;
  cards: CreditCard[];
  canAnalyze: boolean;
  isAnalyzing: boolean;
  onAnalyze: () => void;
}) {
  const t = useTranslations("import");
  return (
    <Card className="max-w-2xl">
      <CardContent className="space-y-5 py-6">
        <ImportSteps current={0} />

        {isAnalyzing ? (
          <ImportAnalyzing fileName={fileName} />
        ) : (
          <>
            <div data-tour="import-upload">
              <ImportFileDrop fileName={fileName} maxMb={maxMb} onFile={onFile} />
            </div>

            <div className="space-y-2" data-tour="import-target">
              <Label htmlFor="import-target">{t("target")}</Label>
              <Select
                id="import-target"
                value={target}
                onChange={(e) => onTargetChange(e.target.value)}
              >
                <option value={TARGET_NONE}>{t("targetNone")}</option>
                {cards.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
                <option value={TARGET_NEW}>{t("targetNewCard")}</option>
              </Select>
            </div>

            <Button data-tour="import-analyze" onClick={onAnalyze} disabled={!canAnalyze}>
              {t("analyze")}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
