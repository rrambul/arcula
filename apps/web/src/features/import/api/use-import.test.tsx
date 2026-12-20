import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useImportPreview, useCommitImport } from "./use-import";
import * as apiClientModule from "@/lib/api-client";
import { createQueryWrapper } from "@/test-utils";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

describe("useImportPreview", () => {
  beforeEach(() => vi.clearAllMocks());

  it("posts the csv and optional card to /import/preview", async () => {
    const preview = { rows: [], detectedCard: null, warnings: [], aiAssisted: true };
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue(preview);

    const { result } = renderHook(() => useImportPreview(), { wrapper: createQueryWrapper() });
    result.current.mutate({ csv: "a,b\n1,2", creditCardId: "card-1" });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.post).toHaveBeenCalledWith("/import/preview", {
      csv: "a,b\n1,2",
      creditCardId: "card-1",
    });
  });
});

describe("useCommitImport", () => {
  beforeEach(() => vi.clearAllMocks());

  it("posts the reviewed rows to /import/commit and returns the counts", async () => {
    const res = { transactionsCreated: 2, installmentPurchasesCreated: 1, cardCreated: false };
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue(res);

    const { result } = renderHook(() => useCommitImport(), { wrapper: createQueryWrapper() });
    const payload = {
      rows: [
        {
          categoryId: "c1",
          title: "Coffee",
          description: null,
          amount: 10,
          date: new Date("2026-06-01"),
          type: "EXPENSE",
          status: "PAID",
        },
      ],
    };
    result.current.mutate(payload as any);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.post).toHaveBeenCalledWith("/import/commit", payload);
    expect(result.current.data).toEqual(res);
  });
});
