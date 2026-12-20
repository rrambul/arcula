import { describe, it, expect, vi, afterEach } from "vitest";
import { blobToBase64, dataUrlToBase64, fitWithin } from "./receipt-image";

describe("fitWithin", () => {
  it("leaves a size within the limit unchanged and never scales up", () => {
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
    expect(fitWithin(1600, 1200, 1600)).toEqual({ width: 1600, height: 1200 });
  });

  it("scales a landscape photo down by its width", () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
  });

  it("scales a portrait photo down by its height", () => {
    expect(fitWithin(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 });
  });

  it("rounds to whole pixels and never returns less than one", () => {
    expect(fitWithin(4032, 3024, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(10000, 1, 1600)).toEqual({ width: 1600, height: 1 });
  });
});

describe("dataUrlToBase64", () => {
  it("drops the data URL prefix", () => {
    expect(dataUrlToBase64("data:image/png;base64,AAAA")).toBe("AAAA");
  });

  it("returns a bare string unchanged", () => {
    expect(dataUrlToBase64("AAAA")).toBe("AAAA");
  });
});

describe("blobToBase64", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("returns the base64 body without the data-URL prefix", async () => {
    await expect(blobToBase64(new Blob(["hello"], { type: "text/plain" }))).resolves.toBe(
      btoa("hello"),
    );
  });

  it("rejects when the reader fails", async () => {
    class FailingReader {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      error = new Error("nope");
      result = null;
      readAsDataURL() {
        queueMicrotask(() => this.onerror?.());
      }
    }
    vi.stubGlobal("FileReader", FailingReader);
    await expect(blobToBase64(new Blob(["x"]))).rejects.toThrow("nope");
  });
});
