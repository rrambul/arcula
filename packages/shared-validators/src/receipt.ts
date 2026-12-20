import { z } from "zod";

export const scanReceiptSchema = z.object({
  /** Base64-encoded image data (no data-URL prefix). */
  image: z.string().min(1).max(10_000_000, "Image is too large"),
  mediaType: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"]),
});

export type ScanReceiptInput = z.infer<typeof scanReceiptSchema>;
