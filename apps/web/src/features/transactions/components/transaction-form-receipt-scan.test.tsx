import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { useReceiptScan } from "./transaction-form-receipt-scan";
import { prepareReceipt } from "../lib/prepare-receipt";
import type { PreparedReceipt } from "../lib/prepare-receipt";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
const scanMutate = vi.fn();
vi.mock("../api/use-scan-receipt", () => ({
  useScanReceipt: () => ({ mutate: scanMutate, isPending: false }),
}));
vi.mock("../lib/prepare-receipt", () => ({ prepareReceipt: vi.fn() }));

beforeEach(() => vi.clearAllMocks());

function pick(file: File) {
  return {
    target: { files: [file], value: "receipt" },
  } as unknown as React.ChangeEvent<HTMLInputElement>;
}

function renderScan() {
  return renderHook(() =>
    useReceiptScan({ form: { getValues: vi.fn(), setValue: vi.fn() }, onSuggestion: vi.fn() }),
  );
}

const png = new File(["x"], "receipt.png", { type: "image/png" });

describe("useReceiptScan", () => {
  it("reports scanning while the photo is prepared, then uploads what came back", async () => {
    let finish!: (value: PreparedReceipt) => void;
    vi.mocked(prepareReceipt).mockReturnValue(
      new Promise<PreparedReceipt>((resolve) => {
        finish = resolve;
      }),
    );
    const { result } = renderScan();

    act(() => {
      void result.current.handleReceiptFile(pick(png));
    });

    await waitFor(() => expect(result.current.isScanning).toBe(true));
    expect(prepareReceipt).toHaveBeenCalledWith(png, "image/png");
    expect(scanMutate).not.toHaveBeenCalled();

    await act(async () => {
      finish({ image: "QUJD", mediaType: "image/jpeg" });
    });

    expect(scanMutate).toHaveBeenCalledWith(
      { image: "QUJD", mediaType: "image/jpeg" },
      expect.anything(),
    );
    expect(result.current.isScanning).toBe(false);
  });

  it("shows the scan error and uploads nothing when the photo cannot be read", async () => {
    vi.mocked(prepareReceipt).mockRejectedValue(new Error("unreadable"));
    const { result } = renderScan();

    await act(() => result.current.handleReceiptFile(pick(png)));

    expect(toast.error).toHaveBeenCalledWith("Couldn't scan the receipt");
    expect(scanMutate).not.toHaveBeenCalled();
    expect(result.current.isScanning).toBe(false);
  });

  it("rejects an unsupported file before preparing it", async () => {
    const { result } = renderScan();

    await act(() =>
      result.current.handleReceiptFile(
        pick(new File(["%PDF"], "r.pdf", { type: "application/pdf" })),
      ),
    );

    expect(toast.error).toHaveBeenCalledWith("Use a JPEG, PNG, WebP or GIF image");
    expect(prepareReceipt).not.toHaveBeenCalled();
  });
});
