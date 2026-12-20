import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { QueryProvider } from "./query-provider";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

function wrapper({ children }: { children: ReactNode }) {
  return <QueryProvider>{children}</QueryProvider>;
}

function useFailingMutation(meta?: { suppressErrorToast?: boolean }) {
  return useMutation({
    mutationFn: () => Promise.reject(new Error("boom")),
    meta,
  });
}

beforeEach(() => vi.clearAllMocks());

describe("QueryProvider", () => {
  it("shows a generic error toast when a mutation fails", async () => {
    const { result } = renderHook(() => useFailingMutation(), { wrapper });
    result.current.mutate();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("unexpected"));
  });

  it("stays quiet for a mutation that shows its own error message", async () => {
    const { result } = renderHook(() => useFailingMutation({ suppressErrorToast: true }), {
      wrapper,
    });
    result.current.mutate();
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(toast.error).not.toHaveBeenCalled();
  });
});
