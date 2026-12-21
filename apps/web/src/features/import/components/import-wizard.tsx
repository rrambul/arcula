"use client";

import { useReducer } from "react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { toast } from "sonner";
import { useCategories } from "@/features/categories";
import { useCreditCards } from "@/features/credit-cards";
import { useImportPreview, useCommitImport } from "../api/use-import";
import {
  INITIAL_IMPORT_WIZARD,
  TARGET_NEW,
  TARGET_NONE,
  importWizardReducer,
} from "../lib/import-wizard";
import { categorySelectId, importedMonths, isCsvFile } from "../lib/import-rows";
import { buildCommitPayload } from "../lib/import-commit";
import { ImportReviewTable } from "./import-review-table";
import { ImportNewCardFields } from "./import-new-card-fields";
import { ImportDone } from "./import-done";
import { ImportUploadCard } from "./import-upload-card";
import { ImportSteps } from "./import-steps";
import { ImportReviewNotices } from "./import-review-notices";
import { ImportReviewFooter } from "./import-review-footer";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { IconArrowLeft as ArrowLeft } from "@tabler/icons-react";

/** A statement export is a few hundred KB at most; anything bigger is not a CSV we should read into memory. */
const MAX_CSV_MB = 2;
const MAX_CSV_BYTES = MAX_CSV_MB * 1024 * 1024;

/** Scrolls a row's category select into view and focuses it, so a screen reader reads "No category". */
function focusCategory(rowId: string) {
  const select = document.getElementById(categorySelectId(rowId));
  if (!select) return;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  select.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
  select.focus({ preventScroll: true });
}

export function ImportWizard() {
  const t = useTranslations("import");
  const tc = useTranslations("common");
  const locale = useLocale();

  const { data: categories } = useCategories();
  const { data: cards } = useCreditCards();
  const previewMutation = useImportPreview();
  const commitMutation = useCommitImport();

  const [state, dispatch] = useReducer(importWizardReducer, INITIAL_IMPORT_WIZARD);
  const { step, csv, fileName, target, rows, newCard, warnings, aiAssisted, result } = state;

  /** Reads a picked or dropped file; false when it is refused (not a CSV, or too big). */
  function handleFile(file: File): boolean {
    if (!isCsvFile(file)) {
      toast.error(t("notCsv"));
      return false;
    }
    if (file.size > MAX_CSV_BYTES) {
      toast.error(t("fileTooLarge", { max: MAX_CSV_MB }));
      return false;
    }
    dispatch({ type: "fileSelected", fileName: file.name });
    const reader = new FileReader();
    reader.onload = () =>
      dispatch({
        type: "csvLoaded",
        csv: typeof reader.result === "string" ? reader.result : "",
      });
    reader.readAsText(file);
    return true;
  }

  async function handleAnalyze() {
    if (!csv.trim()) {
      toast.error(t("noFile"));
      return;
    }
    const creditCardId = target !== TARGET_NONE && target !== TARGET_NEW ? target : undefined;
    try {
      const preview = await previewMutation.mutateAsync({ csv, creditCardId });
      if (preview.rows.length === 0) {
        toast.error(preview.warnings[0] ?? t("noRows"));
        return;
      }
      dispatch({ type: "previewLoaded", preview });
    } catch {
      // The global mutation handler already showed the error.
    }
  }

  async function handleImport() {
    const plan = buildCommitPayload(state, locale);
    if (!plan.ok) {
      // A missing category is shown on its row and counted in the footer; take the user there.
      if (plan.error === "needCategory") {
        if (plan.ids[0]) focusCategory(plan.ids[0]);
      } else toast.error(t(plan.error));
      return;
    }

    try {
      const res = await commitMutation.mutateAsync(plan.payload);
      dispatch({
        type: "imported",
        result: {
          transactions: res.transactionsCreated,
          installments: res.installmentPurchasesCreated,
          months: importedMonths(rows),
        },
      });
    } catch {
      // The global mutation handler already showed the error.
    }
  }

  // ---- Done screen ----
  if (result) {
    return <ImportDone result={result} onImportAnother={() => dispatch({ type: "reset" })} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("subtitle")} guide="import" />

      {step === "upload" && (
        <ImportUploadCard
          fileName={fileName}
          maxMb={MAX_CSV_MB}
          onFile={handleFile}
          target={target}
          onTargetChange={(next) => dispatch({ type: "targetChanged", target: next })}
          cards={cards ?? []}
          canAnalyze={!previewMutation.isPending && csv.trim() !== ""}
          isAnalyzing={previewMutation.isPending}
          onAnalyze={handleAnalyze}
        />
      )}

      {step === "review" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <ImportSteps current={1} />
            <Button variant="ghost" size="sm" onClick={() => dispatch({ type: "backToUpload" })}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              {t("back")}
            </Button>
          </div>

          <ImportReviewNotices warnings={warnings} aiAssisted={aiAssisted} />

          {(categories ?? []).length === 0 && (
            <p className="rounded-md bg-muted p-3 text-sm text-muted-foreground">
              {t("noCategories")}{" "}
              <Link href="/categories" className="underline">
                {tc("create")}
              </Link>
            </p>
          )}

          {target === TARGET_NEW && (
            <ImportNewCardFields
              value={newCard}
              onChange={(patch) => dispatch({ type: "newCardChanged", patch })}
            />
          )}

          <ImportReviewTable
            rows={rows}
            categories={categories ?? []}
            onToggle={(id, include) => dispatch({ type: "rowChanged", id, patch: { include } })}
            onToggleAll={(include) => dispatch({ type: "allToggled", include })}
            onCategoryChange={(id, categoryId) =>
              dispatch({ type: "rowChanged", id, patch: { categoryId } })
            }
            onApplyToSimilar={(id) => dispatch({ type: "categoryAppliedToSimilar", id })}
            onTypeChange={(id, type) => dispatch({ type: "rowChanged", id, patch: { type } })}
            onExpandChange={(id, expand) => dispatch({ type: "rowChanged", id, patch: { expand } })}
          />

          <ImportReviewFooter
            rows={rows}
            isPending={commitMutation.isPending}
            onImport={handleImport}
            onGoToMissing={focusCategory}
          />
        </div>
      )}
    </div>
  );
}
