import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import type { CreditCard } from "@arcula/shared-types";
import {
  useCreditCards,
  useCreditCardStatements,
  useCreateCreditCard,
  useUpdateCreditCard,
  useDeleteCreditCard,
} from "./use-credit-cards";
import * as apiClientModule from "@/lib/api-client";
import { createQueryWrapper } from "@/test-utils";
import { renderMutationHook } from "@/test-utils/invalidation";

vi.mock("@/lib/api-client", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

describe("useCreditCards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches credit cards successfully", async () => {
    const mockCards: CreditCard[] = [
      {
        id: "1",
        userId: "user-1",
        name: "Visa",
        creditLimit: 10000,
        brand: null,
        color: null,
        icon: null,
        closingDay: 15,
        dueDay: 25,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue(mockCards);

    const { result } = renderHook(() => useCreditCards(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual(mockCards);
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith("/credit-cards");
  });

  it("handles fetch error", async () => {
    vi.spyOn(apiClientModule.apiClient, "get").mockRejectedValue(new Error("Failed"));

    const { result } = renderHook(() => useCreditCards(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.error?.message).toBe("Failed");
  });
});

describe("useCreditCardStatements", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches the statements closing in the month", async () => {
    const statements = [{ creditCardId: "1", statementTotal: 100 }];
    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue(statements);

    const { result } = renderHook(() => useCreditCardStatements("2026-06"), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual(statements);
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith(
      "/credit-cards/statements?month=2026-06",
    );
  });
});

describe("useCreateCreditCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates credit card successfully", async () => {
    const newCard = { id: "2", name: "Mastercard" };
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue(newCard);

    const { result } = renderHook(() => useCreateCreditCard(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate({
      name: "Mastercard",
      creditLimit: 5000,
      closingDay: 10,
      dueDay: 20,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.post).toHaveBeenCalledWith("/credit-cards", {
      name: "Mastercard",
      creditLimit: 5000,
      closingDay: 10,
      dueDay: 20,
    });
  });
});

describe("useUpdateCreditCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("updates credit card successfully", async () => {
    const updated = { id: "card-1", name: "Nubank" };
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue(updated);

    const { result } = renderHook(() => useUpdateCreditCard(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate({
      id: "card-1",
      data: { name: "Nubank" },
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.patch).toHaveBeenCalledWith(
      "/credit-cards/card-1",
      expect.objectContaining({ name: "Nubank" }),
    );
  });
});

describe("useDeleteCreditCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("deletes credit card successfully", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockResolvedValue(undefined);

    const { result } = renderHook(() => useDeleteCreditCard(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate("card-123");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.delete).toHaveBeenCalledWith("/credit-cards/card-123");
  });
});

describe("credit card cache invalidation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const newCard = { name: "Mastercard", creditLimit: 5000, closingDay: 10, dueDay: 20 };

  it("refreshes the card list after a create", async () => {
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue({ id: "card-2" });

    const { result, invalidatedKeys } = renderMutationHook(() => useCreateCreditCard());
    result.current.mutate(newCard);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(invalidatedKeys()).toEqual([["credit-cards"], ["credit-card-statements"]]);
  });

  it("refreshes the card list after an update", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({ id: "card-1" });

    const { result, invalidatedKeys } = renderMutationHook(() => useUpdateCreditCard());
    result.current.mutate({ id: "card-1", data: { creditLimit: 8000 } });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(invalidatedKeys()).toEqual([["credit-cards"], ["credit-card-statements"]]);
  });

  it("refreshes the card list after a delete", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockResolvedValue(undefined);

    const { result, invalidatedKeys } = renderMutationHook(() => useDeleteCreditCard());
    result.current.mutate("card-1");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(invalidatedKeys()).toEqual([["credit-cards"], ["credit-card-statements"]]);
  });

  it("marks the cached card list stale so the new limit shows up", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({ id: "card-1" });

    const { result, queryClient, wasInvalidated } = renderMutationHook(() => useUpdateCreditCard());
    queryClient.setQueryData(["credit-cards"], [{ id: "card-1", creditLimit: 5000 }]);

    result.current.mutate({ id: "card-1", data: { creditLimit: 8000 } });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(wasInvalidated(["credit-cards"])).toBe(true);
  });

  it("leaves the cached list alone when the delete fails", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockRejectedValue(new Error("Card in use"));

    const { result, queryClient, invalidatedKeys, wasInvalidated } = renderMutationHook(() =>
      useDeleteCreditCard(),
    );
    queryClient.setQueryData(["credit-cards"], [{ id: "card-1" }]);

    result.current.mutate("card-1");
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(invalidatedKeys()).toEqual([]);
    expect(wasInvalidated(["credit-cards"])).toBe(false);
  });
});
