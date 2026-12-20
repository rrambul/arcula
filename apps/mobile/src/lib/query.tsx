import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Cache data for 5 min and keep it for 30 min after a screen
            // unmounts. Mutations invalidate the affected queries, so data
            // refreshes when something actually changes — switching tabs or
            // reopening a screen reuses the cache instead of reloading.
            // Pull-to-refresh still forces a refetch via refetch().
            staleTime: 1000 * 60 * 5,
            gcTime: 1000 * 60 * 30,
            retry: 1,
          },
        },
      }),
  );
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
