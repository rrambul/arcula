"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import type { CreateTransactionInput } from "@arcula/shared-validators";
import { useScanReceipt } from "../api/use-scan-receipt";
import { prepareReceipt } from "../lib/prepare-receipt";
import { MAX_RECEIPT_MB, checkReceiptFile, receiptFoundAnything } from "../lib/transaction-form";
import type { CategorySuggestion } from "./transaction-form-category-field";
import { Button } from "@/components/ui/button";
import { IconScan as ScanLine } from "@tabler/icons-react";

/**
 * Reads a picked receipt image and pre-fills the form from what the vision
 * model extracted. The photo is downscaled off the main thread before upload
 * (see `prepareReceipt`). Errors show their own toast: the scan mutation
 * suppresses the global one.
 */
export function useReceiptScan({
  form,
  onSuggestion,
}: {
  form: Pick<UseFormReturn<CreateTransactionInput>, "getValues" | "setValue">;
  onSuggestion: (suggestion: CategorySuggestion) => void;
}) {
  const t = useTranslations("transactions");
  const scanMutation = useScanReceipt();
  const { getValues, setValue } = form;
  // True while the photo is being downscaled, before the upload starts.
  const [isPreparing, setIsPreparing] = useState(false);

  async function handleReceiptFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file
    if (!file) return;
    const check = checkReceiptFile(file);
    if (!check.ok) {
      if (check.error === "unsupportedType") toast.error(t("scanUnsupportedType"));
      else toast.error(t("scanTooLarge", { max: MAX_RECEIPT_MB }));
      return;
    }
    setIsPreparing(true);
    try {
      const prepared = await prepareReceipt(file, check.mediaType);
      scanMutation.mutate(prepared, {
        onSuccess: (res) => {
          // Pre-fill editable fields and suggest a category — the user reviews
          // and submits. Nothing is saved automatically.
          if (res.merchant) setValue("title", res.merchant, { shouldValidate: true });
          if (res.amount != null) setValue("amount", res.amount, { shouldValidate: true });
          if (res.date)
            setValue("date", new Date(`${res.date}T00:00:00`), { shouldValidate: true });
          if (res.suggestedCategoryId && res.suggestedCategoryName && !getValues("categoryId")) {
            onSuggestion({ id: res.suggestedCategoryId, name: res.suggestedCategoryName });
          }
          const found = receiptFoundAnything(res);
          toast[found ? "success" : "info"](found ? t("scanFilled") : t("scanEmpty"));
        },
        onError: () => toast.error(t("scanError")),
      });
    } catch {
      // The file could not be read at all (the worker path never throws: it falls back).
      toast.error(t("scanError"));
    } finally {
      setIsPreparing(false);
    }
  }

  return { isScanning: isPreparing || scanMutation.isPending, handleReceiptFile };
}

/** Dashed strip with the hidden camera/file input and the "Scan receipt" button. */
export function TransactionFormReceiptScan({
  isScanning,
  onFile,
}: {
  isScanning: boolean;
  onFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  const t = useTranslations("transactions");
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="flex items-center gap-2 rounded-md border border-dashed border-border p-2">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={onFile}
        aria-hidden="true"
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => fileInputRef.current?.click()}
        disabled={isScanning}
      >
        <ScanLine className="mr-2 h-4 w-4" />
        {isScanning ? t("scanning") : t("scanReceipt")}
      </Button>
      <span className="text-xs text-muted-foreground">{t("scanHint")}</span>
    </div>
  );
}
