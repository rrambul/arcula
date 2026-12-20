import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import {
  useBudgetGroups,
  useCreateBudgetGroup,
  useUpdateBudgetGroup,
  useDeleteBudgetGroup,
  useAssignCategories,
  useAssignInvestments,
  useAssignFunds,
  useBudgetGroupMonthlyTargets,
  useSetBudgetGroupMonthlyTarget,
  useResetBudgetGroupMonthlyTarget,
} from "./use-budget-groups";
import * as apiClientModule from "@/lib/api-client";
import { createQueryWrapper } from "@/test-utils";
import { renderMutationHook } from "@/test-utils/invalidation";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

beforeEach(() => vi.clearAllMocks());

describe("useBudgetGroups", () => {
  it("fetches budget groups", async () => {
    const groups = [{ id: "bg-1", name: "Fixed" }];
    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue(groups);
    const { result } = renderHook(() => useBudgetGroups(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(groups);
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith("/budget-groups");
  });
});

describe("useCreateBudgetGroup", () => {
  it("posts a new group", async () => {
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue({ id: "bg-2" });
    const { result } = renderHook(() => useCreateBudgetGroup(), { wrapper: createQueryWrapper() });
    result.current.mutate({ name: "Lifestyle", monthlyTarget: 4000 } as any);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.post).toHaveBeenCalledWith("/budget-groups", {
      name: "Lifestyle",
      monthlyTarget: 4000,
    });
  });
});

describe("useUpdateBudgetGroup", () => {
  it("patches a group by id", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({ id: "bg-1" });
    const { result } = renderHook(() => useUpdateBudgetGroup(), { wrapper: createQueryWrapper() });
    result.current.mutate({ id: "bg-1", data: { name: "Renamed" } });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.patch).toHaveBeenCalledWith("/budget-groups/bg-1", {
      name: "Renamed",
    });
  });
});

describe("useDeleteBudgetGroup", () => {
  it("deletes a group by id", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockResolvedValue(undefined);
    const { result } = renderHook(() => useDeleteBudgetGroup(), { wrapper: createQueryWrapper() });
    result.current.mutate("bg-1");
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.delete).toHaveBeenCalledWith("/budget-groups/bg-1");
  });
});

describe("useAssignCategories", () => {
  it("patches the categories sub-resource", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({ id: "bg-1" });
    const { result } = renderHook(() => useAssignCategories(), { wrapper: createQueryWrapper() });
    result.current.mutate({ id: "bg-1", data: { categoryIds: ["c1"] } });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.patch).toHaveBeenCalledWith("/budget-groups/bg-1/categories", {
      categoryIds: ["c1"],
    });
  });
});

describe("useAssignInvestments", () => {
  it("patches the investments sub-resource", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({ id: "bg-1" });
    const { result } = renderHook(() => useAssignInvestments(), { wrapper: createQueryWrapper() });
    result.current.mutate({ id: "bg-1", data: { investmentIds: ["i1"] } });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.patch).toHaveBeenCalledWith(
      "/budget-groups/bg-1/investments",
      { investmentIds: ["i1"] },
    );
  });
});

describe("useAssignFunds", () => {
  it("patches the funds sub-resource", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({ id: "bg-1" });
    const { result } = renderHook(() => useAssignFunds(), { wrapper: createQueryWrapper() });
    result.current.mutate({ id: "bg-1", data: { fundIds: ["f1"] } });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.patch).toHaveBeenCalledWith("/budget-groups/bg-1/funds", {
      fundIds: ["f1"],
    });
  });
});

describe("useBudgetGroupMonthlyTargets", () => {
  it("fetches the month's overrides", async () => {
    const overrides = [{ budgetGroupId: "bg-1", month: "2026-07", amount: 1200 }];
    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue(overrides);
    const { result } = renderHook(() => useBudgetGroupMonthlyTargets("2026-07"), {
      wrapper: createQueryWrapper(),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(overrides);
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith(
      "/budget-groups/monthly-targets?month=2026-07",
    );
  });

  it("is disabled without a month", () => {
    vi.spyOn(apiClientModule.apiClient, "get");
    const { result } = renderHook(() => useBudgetGroupMonthlyTargets(""), {
      wrapper: createQueryWrapper(),
    });
    expect(result.current.fetchStatus).toBe("idle");
    expect(apiClientModule.apiClient.get).not.toHaveBeenCalled();
  });
});

describe("useSetBudgetGroupMonthlyTarget", () => {
  it("patches the monthly-target sub-resource", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({
      budgetGroupId: "bg-1",
      month: "2026-07",
      amount: 1200,
    });
    const { result } = renderHook(() => useSetBudgetGroupMonthlyTarget(), {
      wrapper: createQueryWrapper(),
    });
    result.current.mutate({ id: "bg-1", data: { month: "2026-07", amount: 1200 } });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.patch).toHaveBeenCalledWith(
      "/budget-groups/bg-1/monthly-target",
      { month: "2026-07", amount: 1200 },
    );
  });
});

describe("useResetBudgetGroupMonthlyTarget", () => {
  it("deletes the override for a month", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockResolvedValue(undefined);
    const { result } = renderHook(() => useResetBudgetGroupMonthlyTarget(), {
      wrapper: createQueryWrapper(),
    });
    result.current.mutate({ id: "bg-1", month: "2026-07" });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.delete).toHaveBeenCalledWith(
      "/budget-groups/bg-1/monthly-target?month=2026-07",
    );
  });
});

describe("budget group cache invalidation", () => {
  it("refreshes the group list and the dashboard summary after a create", async () => {
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue({ id: "bg-2" });
    const { result, invalidatedKeys } = renderMutationHook(() => useCreateBudgetGroup());
    result.current.mutate({ name: "Lifestyle", monthlyTarget: 4000 } as any);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invalidatedKeys()).toEqual([["budget-groups"], ["summary"]]);
  });

  it("refreshes the group list and the summary after an update", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({ id: "bg-1" });
    const { result, invalidatedKeys } = renderMutationHook(() => useUpdateBudgetGroup());
    result.current.mutate({ id: "bg-1", data: { monthlyTarget: 500 } });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invalidatedKeys()).toEqual([["budget-groups"], ["summary"]]);
  });

  it("refreshes the group list and the summary after a delete", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockResolvedValue(undefined);
    const { result, invalidatedKeys } = renderMutationHook(() => useDeleteBudgetGroup());
    result.current.mutate("bg-1");
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invalidatedKeys()).toEqual([["budget-groups"], ["summary"]]);
  });

  it("also refreshes the categories list when categories are reassigned", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({ id: "bg-1" });
    const { result, invalidatedKeys } = renderMutationHook(() => useAssignCategories());
    result.current.mutate({ id: "bg-1", data: { categoryIds: ["c1"] } });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    // Each category carries its budgetGroupId, so the category list moves too.
    expect(invalidatedKeys()).toEqual([["budget-groups"], ["categories"], ["summary"]]);
  });

  it("also refreshes the investments list when investments are reassigned", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({ id: "bg-1" });
    const { result, invalidatedKeys } = renderMutationHook(() => useAssignInvestments());
    result.current.mutate({ id: "bg-1", data: { investmentIds: ["i1"] } });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invalidatedKeys()).toEqual([["budget-groups"], ["investments"], ["summary"]]);
  });

  it("also refreshes the funds list when funds are reassigned", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({ id: "bg-1" });
    const { result, invalidatedKeys } = renderMutationHook(() => useAssignFunds());
    result.current.mutate({ id: "bg-1", data: { fundIds: ["f1"] } });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invalidatedKeys()).toEqual([["budget-groups"], ["funds"], ["summary"]]);
  });

  it("refreshes only the month-override subtree and the summary when a target is set", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({ budgetGroupId: "bg-1" });
    const { result, invalidatedKeys } = renderMutationHook(() => useSetBudgetGroupMonthlyTarget());
    result.current.mutate({ id: "bg-1", data: { month: "2026-07", amount: 1200 } });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invalidatedKeys()).toEqual([["budget-groups", "monthly-targets"], ["summary"]]);
  });

  it("refreshes the month-override subtree and the summary when a target is reset", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockResolvedValue(undefined);
    const { result, invalidatedKeys } = renderMutationHook(() =>
      useResetBudgetGroupMonthlyTarget(),
    );
    result.current.mutate({ id: "bg-1", month: "2026-07" });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invalidatedKeys()).toEqual([["budget-groups", "monthly-targets"], ["summary"]]);
  });

  it("stales every cached month of overrides when the group itself changes", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockResolvedValue(undefined);
    const { result, queryClient, wasInvalidated } = renderMutationHook(() =>
      useDeleteBudgetGroup(),
    );
    // The override keys hang off the group key, so a group-level invalidation
    // must reach them — a deleted group cannot leave its overrides cached.
    queryClient.setQueryData(["budget-groups"], [{ id: "bg-1" }]);
    queryClient.setQueryData(["budget-groups", "monthly-targets", "2026-07"], []);
    queryClient.setQueryData(["budget-groups", "monthly-targets", "2026-08"], []);
    queryClient.setQueryData(["summary", "2026-07"], {});

    result.current.mutate("bg-1");
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(wasInvalidated(["budget-groups"])).toBe(true);
    expect(wasInvalidated(["budget-groups", "monthly-targets", "2026-07"])).toBe(true);
    expect(wasInvalidated(["budget-groups", "monthly-targets", "2026-08"])).toBe(true);
    expect(wasInvalidated(["summary", "2026-07"])).toBe(true);
  });

  it("stales the month overrides without touching the group list when a target is set", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({ budgetGroupId: "bg-1" });
    const { result, queryClient, wasInvalidated } = renderMutationHook(() =>
      useSetBudgetGroupMonthlyTarget(),
    );
    queryClient.setQueryData(["budget-groups"], [{ id: "bg-1" }]);
    queryClient.setQueryData(["budget-groups", "monthly-targets", "2026-07"], []);

    result.current.mutate({ id: "bg-1", data: { month: "2026-07", amount: 1200 } });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(wasInvalidated(["budget-groups", "monthly-targets", "2026-07"])).toBe(true);
    // The standing targets did not change, so the group list stays fresh.
    expect(wasInvalidated(["budget-groups"])).toBe(false);
  });

  it("leaves the cache alone when assigning categories fails", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockRejectedValue(new Error("Boom"));
    const { result, queryClient, invalidatedKeys, wasInvalidated } = renderMutationHook(() =>
      useAssignCategories(),
    );
    queryClient.setQueryData(["budget-groups"], [{ id: "bg-1" }]);

    result.current.mutate({ id: "bg-1", data: { categoryIds: ["c1"] } });
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(invalidatedKeys()).toEqual([]);
    expect(wasInvalidated(["budget-groups"])).toBe(false);
  });
});
