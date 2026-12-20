import { vi } from "vitest";

export function useMutationStub() {
  return { mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false };
}

export function useQueryStub<T>(data: T) {
  return { data, isLoading: false, error: null, refetch: vi.fn() };
}

export function useQueryLoadingStub() {
  return { data: undefined, isLoading: true, error: null, refetch: vi.fn() };
}

export function useQueryErrorStub(message = "Network error") {
  return {
    data: undefined,
    isLoading: false,
    isError: true,
    error: new Error(message),
    refetch: vi.fn(),
  };
}
