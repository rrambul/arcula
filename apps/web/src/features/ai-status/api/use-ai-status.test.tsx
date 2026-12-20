import { describe, it, expect, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { createQueryWrapper } from "@/test-utils";

vi.mock("@/lib/api-client", () => ({ apiClient: { get: vi.fn() } }));

import { apiClient } from "@/lib/api-client";
import { useAiStatus } from "./use-ai-status";

describe("useAiStatus", () => {
  it("reads GET /ai/status", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ enabled: false });
    const { result } = renderHook(() => useAiStatus(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClient.get).toHaveBeenCalledWith("/ai/status");
    expect(result.current.data).toEqual({ enabled: false });
  });
});
