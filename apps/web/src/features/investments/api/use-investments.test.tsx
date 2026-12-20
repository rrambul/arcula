import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import type { Investment } from "@arcula/shared-types";
import { InvestmentType, MovementType } from "@arcula/shared-types";
import {
  useInvestments,
  useInvestmentSummary,
  useCreateInvestment,
  useUpdateInvestment,
  useDeleteInvestment,
  useAddMovement,
  useUpdateMovement,
  useDeleteMovement,
} from "./use-investments";
import * as apiClientModule from "@/lib/api-client";
import { createQueryWrapper } from "@/test-utils";

vi.mock("@/lib/api-client", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

describe("useInvestments", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches investments successfully", async () => {
    const mockInvestments: Investment[] = [
      {
        id: "1",
        userId: "user-1",
        parentId: null,
        name: "CDB",
        notes: null,
        type: InvestmentType.FIXED_INCOME,
        amount: 10000,
        date: new Date(),
        isPlanned: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue(mockInvestments);

    const { result } = renderHook(() => useInvestments(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual(mockInvestments);
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith("/investments");
  });

  it("handles fetch error", async () => {
    vi.spyOn(apiClientModule.apiClient, "get").mockRejectedValue(new Error("Failed"));

    const { result } = renderHook(() => useInvestments(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});

describe("useInvestmentSummary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches investment summary for a month", async () => {
    const mockSummary = {
      month: "2026-06",
      totalActive: 50000,
      totalPlanned: 5000,
      totalAllPlanned: 10000,
      projectedTotal: 55000,
      activeCount: 3,
      plannedCount: 1,
      allPlannedCount: 2,
      activeCdiYield: {},
      plannedCdiYield: {},
    };

    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue(mockSummary);

    const { result } = renderHook(() => useInvestmentSummary("2026-06"), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith(
      "/investments/summary?month=2026-06",
    );
  });

  it("does not fetch when month is empty", async () => {
    const { result } = renderHook(() => useInvestmentSummary(""), {
      wrapper: createQueryWrapper(),
    });

    expect(result.current.fetchStatus).toBe("idle");
  });
});

describe("useCreateInvestment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates investment successfully", async () => {
    const newInvestment = { id: "2", name: "Tesouro Selic" };
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue(newInvestment);

    const { result } = renderHook(() => useCreateInvestment(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate({
      name: "Tesouro Selic",
      type: InvestmentType.TREASURY,
      amount: 5000,
      date: new Date("2026-06-01"),
      isPlanned: false,
      recordTransaction: true,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.post).toHaveBeenCalledWith(
      "/investments?locale=en",
      expect.objectContaining({ name: "Tesouro Selic" }),
    );
  });
});

describe("useUpdateInvestment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("updates investment successfully", async () => {
    const updated = { id: "inv-1", name: "Updated CDB" };
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue(updated);

    const { result } = renderHook(() => useUpdateInvestment(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate({
      id: "inv-1",
      data: { name: "Updated CDB" },
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.patch).toHaveBeenCalledWith(
      "/investments/inv-1",
      expect.objectContaining({ name: "Updated CDB" }),
    );
  });
});

describe("useDeleteInvestment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("deletes investment successfully", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockResolvedValue(undefined);

    const { result } = renderHook(() => useDeleteInvestment(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate("inv-123");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.delete).toHaveBeenCalledWith("/investments/inv-123");
  });
});

describe("useAddMovement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("posts a movement to an investment", async () => {
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue({ id: "inv-1", name: "CDB" });

    const { result } = renderHook(() => useAddMovement(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate({
      investmentId: "inv-1",
      data: {
        type: MovementType.APORTE,
        amount: 1000,
        date: new Date("2026-06-01"),
        isPlanned: false,
        recordTransaction: true,
      },
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.post).toHaveBeenCalledWith(
      "/investments/inv-1/movements?locale=en",
      expect.objectContaining({ amount: 1000, type: MovementType.APORTE }),
    );
  });
});

describe("useUpdateMovement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("patches a movement", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({ id: "inv-1" });

    const { result } = renderHook(() => useUpdateMovement(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate({ investmentId: "inv-1", movementId: "mov-1", data: { amount: 750 } });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.patch).toHaveBeenCalledWith(
      "/investments/inv-1/movements/mov-1?locale=en",
      expect.objectContaining({ amount: 750 }),
    );
  });
});

describe("useDeleteMovement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("deletes a movement", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockResolvedValue(undefined);

    const { result } = renderHook(() => useDeleteMovement(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate({ investmentId: "inv-1", movementId: "mov-1" });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.delete).toHaveBeenCalledWith(
      "/investments/inv-1/movements/mov-1",
    );
  });
});
