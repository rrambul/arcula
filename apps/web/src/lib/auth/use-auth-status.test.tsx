import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { createQueryWrapper, jsonResponse } from "@/test-utils";
import { useAuthStatus } from "./use-auth-status";

const mockFetch = vi.fn<typeof fetch>();

beforeEach(() => vi.stubGlobal("fetch", mockFetch));

afterEach(() => {
  vi.unstubAllGlobals();
  mockFetch.mockReset();
});

describe("useAuthStatus", () => {
  it("reads the install's status from the API", async () => {
    const status = { needsSetup: false, signupOpen: false, emailEnabled: true };
    mockFetch.mockResolvedValue(jsonResponse(status));

    const { result } = renderHook(() => useAuthStatus(), { wrapper: createQueryWrapper() });

    await waitFor(() => expect(result.current.data).toEqual(status));
    expect(mockFetch).toHaveBeenCalledWith("/api/auth/setup", { credentials: "same-origin" });
  });

  it("shares one request between the components of a page", async () => {
    mockFetch.mockResolvedValue(
      jsonResponse({ needsSetup: false, signupOpen: true, emailEnabled: true }),
    );
    const wrapper = createQueryWrapper();

    const first = renderHook(() => useAuthStatus(), { wrapper });
    const second = renderHook(() => useAuthStatus(), { wrapper });

    await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
    await waitFor(() => expect(second.result.current.isSuccess).toBe(true));
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("reports a failure with no data", async () => {
    mockFetch.mockResolvedValue(jsonResponse({ message: "Down" }, 503));

    const { result } = renderHook(() => useAuthStatus(), { wrapper: createQueryWrapper() });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(result.current.error).toMatchObject({ statusCode: 503 });
  });
});
