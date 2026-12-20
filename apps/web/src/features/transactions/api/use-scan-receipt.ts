import { useMutation } from "@tanstack/react-query";
import type { ReceiptExtraction } from "@arcula/shared-types";
import { apiClient } from "@/lib/api-client";

export type ReceiptMediaType = "image/jpeg" | "image/png" | "image/webp" | "image/gif";

interface ScanArgs {
  image: string; // base64, no data-URL prefix
  mediaType: ReceiptMediaType;
}

/**
 * Sends a receipt image to the vision model for extraction. Returns suggested
 * values (merchant/amount/date/category) for the user to review — it never
 * creates a transaction; the user confirms by submitting the form.
 */
export function useScanReceipt() {
  return useMutation({
    mutationFn: (args: ScanArgs) => apiClient.post<ReceiptExtraction>("/receipts/scan", args),
    // The form shows its own "couldn't read the receipt" message on failure.
    meta: { suppressErrorToast: true },
  });
}
