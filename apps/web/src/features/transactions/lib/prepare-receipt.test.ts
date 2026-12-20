import { describe, it, expect, vi, afterEach } from "vitest";
import { track } from "@/lib/analytics";
import { prepareReceipt } from "./prepare-receipt";
import { RECEIPT_WORKER_TIMEOUT_MS } from "./receipt-image";
import type { ReceiptWorkerResult } from "./receipt-image";

vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

/** How the fake worker behaves once it gets the file. */
type Behaviour = ReceiptWorkerResult | Error | "silent" | "unreadableAnswer" | "throwOnConstruct";

/** Stands in for the browser's Worker (plus the canvas globals the feature check looks for). */
function stubWorker(behaviour: Behaviour) {
  const instances: FakeWorker[] = [];
  class FakeWorker {
    onmessage: ((event: MessageEvent<ReceiptWorkerResult>) => void) | null = null;
    onmessageerror: ((event: MessageEvent) => void) | null = null;
    onerror: ((event: ErrorEvent) => void) | null = null;
    terminate = vi.fn();
    readonly posted: unknown[] = [];
    readonly preventDefault = vi.fn();
    constructor(readonly url: URL | string) {
      if (behaviour === "throwOnConstruct") throw new Error("SecurityError");
      instances.push(this);
    }
    postMessage(data: unknown) {
      this.posted.push(data);
      if (behaviour === "silent") return;
      queueMicrotask(() => {
        if (behaviour === "unreadableAnswer") this.onmessageerror?.({} as MessageEvent);
        else if (behaviour instanceof Error) {
          const event = {
            error: behaviour,
            message: behaviour.message,
            preventDefault: this.preventDefault,
          };
          this.onerror?.(event as unknown as ErrorEvent);
        } else this.onmessage?.({ data: behaviour } as MessageEvent<ReceiptWorkerResult>);
      });
    }
  }
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal("OffscreenCanvas", vi.fn());
  vi.stubGlobal("createImageBitmap", vi.fn());
  return instances;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.mocked(track).mockClear();
});

// 10 bytes, so a worker answer with fewer bytes counts as smaller.
const file = new File(["0123456789"], "receipt.png", { type: "image/png" });
const original = { image: btoa("0123456789"), mediaType: "image/png" };
const smallerJpeg: ReceiptWorkerResult = {
  ok: true,
  image: "QUJD",
  mediaType: "image/jpeg",
  bytes: 3,
};

describe("prepareReceipt", () => {
  it("sends the original file when the browser has no Worker or OffscreenCanvas", async () => {
    await expect(prepareReceipt(file, "image/png")).resolves.toEqual(original);
    expect(track).not.toHaveBeenCalled();
  });

  it("uses the worker's JPEG when it is smaller than the original", async () => {
    const workers = stubWorker(smallerJpeg);
    await expect(prepareReceipt(file, "image/png")).resolves.toEqual({
      image: "QUJD",
      mediaType: "image/jpeg",
    });
    expect(workers).toHaveLength(1);
    expect(String(workers[0]!.url)).toContain("receipt-image.worker");
    expect(workers[0]!.posted).toEqual([file]);
    expect(workers[0]!.terminate).toHaveBeenCalledTimes(1);
    expect(track).not.toHaveBeenCalled();
  });

  it("keeps the original when the re-encoded image is not smaller, without counting it as a failure", async () => {
    stubWorker({ ...smallerJpeg, bytes: 10 });
    await expect(prepareReceipt(file, "image/png")).resolves.toEqual(original);
    expect(track).not.toHaveBeenCalled();
  });

  it("keeps the original when the canvas encoded something other than JPEG", async () => {
    stubWorker({ ...smallerJpeg, mediaType: "image/png" });
    await expect(prepareReceipt(file, "image/png")).resolves.toEqual(original);
    expect(track).toHaveBeenCalledWith("receipt_downscale_skipped", {
      reason: "encoded as image/png",
    });
  });

  it("falls back to the original when the worker reports a failure", async () => {
    const workers = stubWorker({ ok: false, reason: "decode failed" });
    await expect(prepareReceipt(file, "image/webp")).resolves.toEqual({
      ...original,
      mediaType: "image/webp",
    });
    expect(workers[0]!.terminate).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith("receipt_downscale_skipped", { reason: "decode failed" });
  });

  it("falls back when the worker itself errors, e.g. its script did not load, and keeps the error out of the global handler", async () => {
    const workers = stubWorker(new Error("boom"));
    await expect(prepareReceipt(file, "image/png")).resolves.toEqual(original);
    expect(workers[0]!.preventDefault).toHaveBeenCalledTimes(1);
    expect(workers[0]!.terminate).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith("receipt_downscale_skipped", { reason: "boom" });
  });

  it("falls back when the worker's answer cannot be read", async () => {
    const workers = stubWorker("unreadableAnswer");
    await expect(prepareReceipt(file, "image/png")).resolves.toEqual(original);
    expect(workers[0]!.terminate).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith("receipt_downscale_skipped", {
      reason: "The worker's answer could not be read",
    });
  });

  it("falls back when the worker cannot even be constructed", async () => {
    stubWorker("throwOnConstruct");
    await expect(prepareReceipt(file, "image/png")).resolves.toEqual(original);
    expect(track).toHaveBeenCalledWith("receipt_downscale_skipped", { reason: "SecurityError" });
  });

  it("gives up on a worker that never answers and sends the original", async () => {
    vi.useFakeTimers();
    const workers = stubWorker("silent");
    const pending = prepareReceipt(file, "image/png");
    await vi.advanceTimersByTimeAsync(RECEIPT_WORKER_TIMEOUT_MS);
    await vi.runAllTimersAsync();
    vi.useRealTimers();
    await expect(pending).resolves.toEqual(original);
    expect(workers[0]!.terminate).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith("receipt_downscale_skipped", {
      reason: `No answer in ${RECEIPT_WORKER_TIMEOUT_MS} ms`,
    });
  });
});
