import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import {
  useAssistantMemories,
  useCreateAssistantMemory,
  useUpdateAssistantMemory,
  useDeleteAssistantMemory,
} from "./use-assistant-memory";
import * as apiClientModule from "@/lib/api-client";
import { createQueryWrapper } from "@/test-utils";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

beforeEach(() => vi.clearAllMocks());

const memory = {
  id: "mem-1",
  kind: "GOAL" as const,
  content: "Saving for a trip to Japan",
  sourceThreadId: null,
  createdAt: "2026-07-01T00:00:00.000Z",
  updatedAt: "2026-07-01T00:00:00.000Z",
};

describe("useAssistantMemories", () => {
  it("fetches what the assistant remembers", async () => {
    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue([memory]);
    const { result } = renderHook(() => useAssistantMemories(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([memory]);
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith("/chat/memories");
  });
});

describe("useCreateAssistantMemory", () => {
  it("posts a new memory", async () => {
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue(memory);
    const { result } = renderHook(() => useCreateAssistantMemory(), {
      wrapper: createQueryWrapper(),
    });
    result.current.mutate({ kind: "GOAL", content: "Saving for a trip to Japan" });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.post).toHaveBeenCalledWith("/chat/memories", {
      kind: "GOAL",
      content: "Saving for a trip to Japan",
    });
  });
});

describe("useUpdateAssistantMemory", () => {
  it("patches the memory without sending the id in the body", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue(memory);
    const { result } = renderHook(() => useUpdateAssistantMemory(), {
      wrapper: createQueryWrapper(),
    });
    result.current.mutate({ id: "mem-1", content: "Updated" });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.patch).toHaveBeenCalledWith("/chat/memories/mem-1", {
      content: "Updated",
    });
  });
});

describe("useDeleteAssistantMemory", () => {
  it("deletes the memory", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockResolvedValue(undefined);
    const { result } = renderHook(() => useDeleteAssistantMemory(), {
      wrapper: createQueryWrapper(),
    });
    result.current.mutate("mem-1");
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.delete).toHaveBeenCalledWith("/chat/memories/mem-1");
  });
});
