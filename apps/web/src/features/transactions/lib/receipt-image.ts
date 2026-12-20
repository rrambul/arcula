import type { ReceiptMediaType } from "../api/use-scan-receipt";

/**
 * Pure helpers behind the receipt downscale: the target size, the encoding
 * settings, the base64 reading and the message the worker answers with.
 * `prepare-receipt.ts` drives the worker; `receipt-image.worker.ts` is the only
 * file that touches the canvas. Nothing here imports the rest of the feature,
 * so the worker bundle stays just these helpers.
 */

/**
 * Longest edge, in pixels, a receipt is scaled down to before upload. The
 * default vision model is a standard-tier one, which downsizes anything past
 * 1,568 px on the long edge itself, so a tall receipt is already squeezed to
 * that size server-side; more pixels only cost upload time. A high-resolution
 * vision model (Claude 4.7 and later) accepts up to 2,576 px: raise this if the
 * vision role moves there.
 */
export const RECEIPT_MAX_EDGE = 1600;

/** JPEG quality of the re-encoded receipt. */
export const RECEIPT_JPEG_QUALITY = 0.85;

/**
 * Every downscaled receipt is re-encoded as JPEG: receipts are photos, with no
 * transparency or animation worth keeping.
 */
export const RECEIPT_OUTPUT_TYPE = "image/jpeg" satisfies ReceiptMediaType;

/** How long the main thread waits for the worker's answer before it sends the original instead. */
export const RECEIPT_WORKER_TIMEOUT_MS = 15_000;

/**
 * What the worker posts back for one file. A failure is a message, never a
 * thrown error (see the worker). `mediaType` is what the canvas actually
 * encoded, which can differ from what was asked for.
 */
export type ReceiptWorkerResult =
  { ok: true; image: string; mediaType: string; bytes: number } | { ok: false; reason: string };

export interface ImageSize {
  width: number;
  height: number;
}

/**
 * Scales a size down so its longest edge is at most `maxEdge`, keeping the
 * aspect ratio. A size already within the limit comes back unchanged: nothing
 * is ever scaled up.
 */
export function fitWithin(width: number, height: number, maxEdge: number): ImageSize {
  const longest = Math.max(width, height);
  if (longest <= maxEdge) return { width, height };
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** The base64 part of a FileReader data URL ("data:image/png;base64,AAAA" → "AAAA"). */
export function dataUrlToBase64(result: string): string {
  return result.includes(",") ? (result.split(",")[1] ?? "") : result;
}

/** Reads a blob as base64 without the data-URL prefix. Works on the main thread and inside a worker. */
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(dataUrlToBase64(typeof reader.result === "string" ? reader.result : ""));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the file"));
    reader.readAsDataURL(blob);
  });
}
