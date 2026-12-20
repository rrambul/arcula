import * as ImagePicker from "expo-image-picker";
import type { ReceiptMediaType } from "../api/use-finances";

export interface PickedReceipt {
  /** Base64 image data, without the data-URL prefix. */
  image: string;
  mediaType: ReceiptMediaType;
}

function mediaTypeFrom(mime: string | null | undefined): ReceiptMediaType {
  switch (mime) {
    case "image/png":
      return "image/png";
    case "image/webp":
      return "image/webp";
    case "image/gif":
      return "image/gif";
    default:
      return "image/jpeg";
  }
}

/**
 * Opens the photo library, returning the chosen receipt as base64 (or null if
 * the user cancels / denies permission). The caller sends it to `useScanReceipt`.
 */
export async function pickReceiptFromLibrary(): Promise<PickedReceipt | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return null;

  const result = await ImagePicker.launchImageLibraryAsync({
    base64: true,
    quality: 0.6,
    mediaTypes: ["images"],
  });
  if (result.canceled || result.assets.length === 0) return null;

  const asset = result.assets[0];
  if (!asset?.base64) return null;
  return { image: asset.base64, mediaType: mediaTypeFrom(asset.mimeType) };
}

/**
 * Opens the camera to capture a receipt, returning it as base64 (or null on
 * cancel / denied permission).
 */
export async function captureReceipt(): Promise<PickedReceipt | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) return null;

  const result = await ImagePicker.launchCameraAsync({
    base64: true,
    quality: 0.6,
  });
  if (result.canceled || result.assets.length === 0) return null;

  const asset = result.assets[0];
  if (!asset?.base64) return null;
  return { image: asset.base64, mediaType: mediaTypeFrom(asset.mimeType) };
}
