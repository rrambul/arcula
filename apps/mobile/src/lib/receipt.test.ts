import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("expo-image-picker", () => ({
  requestMediaLibraryPermissionsAsync: vi.fn(),
  requestCameraPermissionsAsync: vi.fn(),
  launchImageLibraryAsync: vi.fn(),
  launchCameraAsync: vi.fn(),
}));

import * as ImagePicker from "expo-image-picker";
import { captureReceipt, pickReceiptFromLibrary } from "./receipt";

const mock = vi.mocked(ImagePicker);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("pickReceiptFromLibrary", () => {
  it("returns null when library permission is denied", async () => {
    mock.requestMediaLibraryPermissionsAsync.mockResolvedValue({ granted: false } as never);

    expect(await pickReceiptFromLibrary()).toBeNull();
    expect(mock.launchImageLibraryAsync).not.toHaveBeenCalled();
  });

  it("returns null when the picker is canceled", async () => {
    mock.requestMediaLibraryPermissionsAsync.mockResolvedValue({ granted: true } as never);
    mock.launchImageLibraryAsync.mockResolvedValue({ canceled: true, assets: null } as never);

    expect(await pickReceiptFromLibrary()).toBeNull();
  });

  it("maps a png asset to image/png", async () => {
    mock.requestMediaLibraryPermissionsAsync.mockResolvedValue({ granted: true } as never);
    mock.launchImageLibraryAsync.mockResolvedValue({
      canceled: false,
      assets: [{ base64: "PNGDATA", mimeType: "image/png" }],
    } as never);

    expect(await pickReceiptFromLibrary()).toEqual({ image: "PNGDATA", mediaType: "image/png" });
  });

  it("falls back to image/jpeg for an unknown/empty mime type", async () => {
    mock.requestMediaLibraryPermissionsAsync.mockResolvedValue({ granted: true } as never);
    mock.launchImageLibraryAsync.mockResolvedValue({
      canceled: false,
      assets: [{ base64: "RAWDATA", mimeType: "" }],
    } as never);

    expect(await pickReceiptFromLibrary()).toEqual({ image: "RAWDATA", mediaType: "image/jpeg" });
  });
});

describe("captureReceipt", () => {
  it("returns null when camera permission is denied", async () => {
    mock.requestCameraPermissionsAsync.mockResolvedValue({ granted: false } as never);

    expect(await captureReceipt()).toBeNull();
    expect(mock.launchCameraAsync).not.toHaveBeenCalled();
  });

  it("returns null when the camera is canceled", async () => {
    mock.requestCameraPermissionsAsync.mockResolvedValue({ granted: true } as never);
    mock.launchCameraAsync.mockResolvedValue({ canceled: true, assets: null } as never);

    expect(await captureReceipt()).toBeNull();
  });

  it("maps a png asset to image/png", async () => {
    mock.requestCameraPermissionsAsync.mockResolvedValue({ granted: true } as never);
    mock.launchCameraAsync.mockResolvedValue({
      canceled: false,
      assets: [{ base64: "PNGDATA", mimeType: "image/png" }],
    } as never);

    expect(await captureReceipt()).toEqual({ image: "PNGDATA", mediaType: "image/png" });
  });

  it("falls back to image/jpeg for an unknown/empty mime type", async () => {
    mock.requestCameraPermissionsAsync.mockResolvedValue({ granted: true } as never);
    mock.launchCameraAsync.mockResolvedValue({
      canceled: false,
      assets: [{ base64: "RAWDATA", mimeType: undefined }],
    } as never);

    expect(await captureReceipt()).toEqual({ image: "RAWDATA", mediaType: "image/jpeg" });
  });
});
