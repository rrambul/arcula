import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { QueryKey } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { vi } from "vitest";

/**
 * Renders a mutation hook against a real QueryClient with invalidateQueries
 * under a spy, so a test can pin the exact set of cache keys the mutation
 * refreshes on success. A missed key is invisible in an E2E run and shows up
 * for the user as a stale dashboard total for the whole staleTime.
 *
 * `invalidatedKeys()` returns the queryKey of every invalidateQueries call in
 * order; `queryClient` is a real client, so a test can also seed entries with
 * setQueryData and assert which of them actually got marked stale.
 */
export function renderMutationHook<TResult>(hook: () => TResult) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }
  const rendered = renderHook(hook, { wrapper: Wrapper });

  const invalidatedKeys = (): (QueryKey | undefined)[] =>
    invalidateSpy.mock.calls.map((call) => call[0]?.queryKey);

  /** True when a seeded cache entry was marked stale by the mutation. */
  const wasInvalidated = (queryKey: QueryKey): boolean =>
    queryClient.getQueryState(queryKey)?.isInvalidated ?? false;

  return { ...rendered, queryClient, invalidateSpy, invalidatedKeys, wasInvalidated };
}
