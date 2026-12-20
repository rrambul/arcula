"use client";

import { QueryClient, QueryClientProvider, MutationCache } from "@tanstack/react-query";
import { useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ApiError } from "@/lib/api-error";

declare module "@tanstack/react-query" {
  interface Register {
    mutationMeta: {
      /**
       * Set on a mutation that shows its own, more specific error message, so
       * the user doesn't get that one and the generic one below for one failure.
       */
      suppressErrorToast?: boolean;
    };
  }
}

export function QueryProvider({ children }: { children: ReactNode }) {
  const t = useTranslations("errors");
  const tRef = useRef(t);
  tRef.current = t;

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Cache data for 5 min and keep it for 30 min after components
            // unmount. Mutations invalidate the affected queries, so data
            // refreshes when something actually changes — navigating between
            // pages or refocusing the tab reuses the cache instead of
            // reloading. (On-demand AI queries override this with their own
            // staleTime: Infinity.)
            staleTime: 1000 * 60 * 5,
            gcTime: 1000 * 60 * 30,
            refetchOnWindowFocus: false,
            retry: 2,
            retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 5000),
            // Offline, still send the request: the service worker answers it
            // with the last data it kept (read-only offline reading).
            networkMode: "offlineFirst",
          },
          mutations: {
            // Offline, fail at once instead of pausing: a paused mutation would
            // replay later, and writes are never queued.
            networkMode: "always",
          },
        },
        mutationCache: new MutationCache({
          onError: (error, _variables, _context, mutation) => {
            if (mutation.meta?.suppressErrorToast) return;
            if (error instanceof ApiError) {
              if (error.isUnauthorized) {
                toast.error(tRef.current("sessionExpired"));
                return;
              }
              toast.error(error.message);
            } else {
              toast.error(tRef.current("unexpected"));
            }
          },
        }),
      }),
  );

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
