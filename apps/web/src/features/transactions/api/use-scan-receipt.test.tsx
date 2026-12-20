import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useScanReceipt } from "./use-scan-receipt";
import * as apiClientModule from "@/lib/api-client";
import { createQueryWrapper } from "@/test-utils";

vi.mock("@/lib/api-client", () => ({
  apiClient: { post: vi.fn() },
}));

beforeEach(() => vi.clearAllMocks());

describe("useScanReceipt", () => {
  it("posts the base64 image to /receipts/scan and returns the extraction", async () => {
    const extraction = {
      merchant: "Uber",
      amount: 24,
      date: "2026-06-01",
      suggestedCategoryId: "c1",
      suggestedCategoryName: "Transport",
    };
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue(extraction);
    const { result } = renderHook(() => useScanReceipt(), { wrapper: createQueryWrapper() });
    result.current.mutate({ image: "BASE64", mediaType: "image/jpeg" });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(extraction);
    expect(apiClientModule.apiClient.post).toHaveBeenCalledWith("/receipts/scan", {
      image: "BASE64",
      mediaType: "image/jpeg",
    });
  });

  it("opts out of the global error toast — the form shows its own scan error", async () => {
    vi.spyOn(apiClientModule.apiClient, "post").mockRejectedValue(new Error("vision down"));
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useScanReceipt(), { wrapper });
    result.current.mutate({ image: "BASE64", mediaType: "image/png" });
    await waitFor(() => expect(result.current.isError).toBe(true));
    const [mutation] = client.getMutationCache().getAll();
    expect(mutation?.meta?.suppressErrorToast).toBe(true);
  });
});
