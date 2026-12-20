import type { ReceiptMediaType } from "../api/use-scan-receipt";
import { track } from "@/lib/analytics";
import { RECEIPT_OUTPUT_TYPE, RECEIPT_WORKER_TIMEOUT_MS, blobToBase64 } from "./receipt-image";
import type { ReceiptWorkerResult } from "./receipt-image";

/** What the scan endpoint takes: base64 without the data-URL prefix, and its type. */
export interface PreparedReceipt {
  image: string;
  mediaType: ReceiptMediaType;
}

/** True when this browser can downscale off the main thread. */
function canDownscale(): boolean {
  return (
    typeof Worker !== "undefined" &&
    typeof OffscreenCanvas !== "undefined" &&
    typeof createImageBitmap !== "undefined"
  );
}

/** Posts the file and settles with the worker's answer; rejects when the worker errors or its answer can't be read. */
function askWorker(worker: Worker, file: File): Promise<ReceiptWorkerResult> {
  return new Promise((resolve, reject) => {
    worker.onmessage = (event: MessageEvent<ReceiptWorkerResult>) => resolve(event.data);
    worker.onmessageerror = () => reject(new Error("The worker's answer could not be read"));
    worker.onerror = (event) => {
      // Handled here: without this the same error also surfaces as an unrelated global error.
      event.preventDefault();
      const { error } = event as { error: unknown };
      reject(error instanceof Error ? error : new Error(event.message || "The worker failed"));
    };
    worker.postMessage(file);
  });
}

/** Rejects when `promise` has not settled within `ms`. */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`No answer in ${ms} ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Turns a picked receipt into what the scan endpoint takes. A browser with Web
 * Workers and OffscreenCanvas gets the image downscaled and re-encoded off the
 * main thread first (a phone photo shrinks several times over, which makes the
 * upload and the vision call cheaper). Anything else, and any failure or
 * silence from the worker, sends the original file exactly as before, and
 * records why: a broken worker path shows up in analytics instead of silently
 * uploading full-size photos.
 *
 * One worker per call, terminated once it answers: scans are rare, so the
 * spin-up cost is nothing and there is no lifecycle to get wrong.
 */
export async function prepareReceipt(
  file: File,
  mediaType: ReceiptMediaType,
): Promise<PreparedReceipt> {
  const original = async (): Promise<PreparedReceipt> => ({
    image: await blobToBase64(file),
    mediaType,
  });
  const skipped = (reason: string) => {
    track("receipt_downscale_skipped", { reason });
    return original();
  };
  if (!canDownscale()) return original();

  let worker: Worker | undefined;
  let answer: { result: ReceiptWorkerResult } | { error: unknown };
  try {
    // Constructed inside the try: a cross-origin chunk URL or a blocking CSP throws right here.
    worker = new Worker(new URL("./receipt-image.worker.ts", import.meta.url));
    answer = { result: await withTimeout(askWorker(worker, file), RECEIPT_WORKER_TIMEOUT_MS) };
  } catch (error) {
    answer = { error };
  } finally {
    worker?.terminate();
  }
  if ("error" in answer) {
    const { error } = answer;
    return skipped(error instanceof Error ? error.message : String(error));
  }

  const { result } = answer;
  if (!result.ok) return skipped(result.reason);
  // The canvas falls back to PNG when it can't encode JPEG: a PNG labelled JPEG would be rejected upstream.
  if (result.mediaType !== RECEIPT_OUTPUT_TYPE) return skipped(`encoded as ${result.mediaType}`);
  // A small image re-encoded can come out larger than it went in: keep the original then.
  if (result.bytes >= file.size) return original();
  return { image: result.image, mediaType: RECEIPT_OUTPUT_TYPE };
}
