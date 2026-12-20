import { vi } from "vitest";

/** React Query-shaped return values for mocking the data hooks in component tests. */
export function useQueryStub<T>(data: T) {
  return {
    data,
    isLoading: false,
    error: null,
    isRefetching: false,
    isSuccess: true,
    refetch: vi.fn(),
  };
}

export function useQueryLoadingStub() {
  return {
    data: undefined,
    isLoading: true,
    error: null,
    isRefetching: false,
    isSuccess: false,
    refetch: vi.fn(),
  };
}

export function useQueryErrorStub(message = "Network error") {
  return {
    data: undefined,
    isLoading: false,
    error: new Error(message),
    isRefetching: false,
    isSuccess: false,
    refetch: vi.fn(),
  };
}

export function useMutationStub() {
  return { mutate: vi.fn(), mutateAsync: vi.fn(async () => undefined), isPending: false };
}
