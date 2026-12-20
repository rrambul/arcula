import {
  RECEIPT_JPEG_QUALITY,
  RECEIPT_MAX_EDGE,
  RECEIPT_OUTPUT_TYPE,
  blobToBase64,
  fitWithin,
} from "./receipt-image";
import type { ReceiptWorkerResult } from "./receipt-image";

/**
 * Downscales one receipt off the main thread: decode, draw at the target size,
 * re-encode as JPEG, answer with the base64. The decisions (size, quality,
 * output type) live in `receipt-image.ts`; this file only calls the browser.
 *
 * Every failure answers `{ ok: false }`. A rejected promise inside a worker
 * never reaches the parent's `onerror`, so an unanswered message would leave
 * the scan button stuck.
 */
self.onmessage = async (event: MessageEvent<File>) => {
  const reply = (result: ReceiptWorkerResult) => postMessage(result);
  try {
    // "from-image" applies the EXIF rotation: phone receipts are portrait and carry it.
    const bitmap = await createImageBitmap(event.data, { imageOrientation: "from-image" });
    const { width, height } = fitWithin(bitmap.width, bitmap.height, RECEIPT_MAX_EDGE);
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No 2d canvas context");
    // JPEG has no alpha. Without this, a transparent background (a screenshot or
    // a scanner-app export) turns black and the text on it disappears.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await canvas.convertToBlob({
      type: RECEIPT_OUTPUT_TYPE,
      quality: RECEIPT_JPEG_QUALITY,
    });
    // `convertToBlob` silently falls back to PNG when it can't encode the
    // requested type, so the caller checks `mediaType` rather than trusting it.
    reply({ ok: true, image: await blobToBase64(blob), mediaType: blob.type, bytes: blob.size });
  } catch (error) {
    reply({ ok: false, reason: error instanceof Error ? error.message : String(error) });
  }
};
