import { describe, it, expect, vi, afterEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { useServiceWorker } from "./use-service-worker";

class FakeWorker extends EventTarget {
  state = "installing";
  postMessage = vi.fn();
}

function installFakeContainer(waiting: FakeWorker | null = null) {
  const reg = Object.assign(new EventTarget(), {
    waiting,
    installing: null as FakeWorker | null,
    update: vi.fn().mockResolvedValue(undefined),
  });
  const container = Object.assign(new EventTarget(), {
    controller: {},
    register: vi.fn().mockResolvedValue(reg),
  });
  Object.defineProperty(navigator, "serviceWorker", { value: container, configurable: true });
  return { reg, container };
}

afterEach(() => {
  vi.unstubAllEnvs();
  Reflect.deleteProperty(navigator, "serviceWorker");
});

describe("useServiceWorker", () => {
  it("does nothing outside production", () => {
    const { container } = installFakeContainer();
    const { result } = renderHook(() => useServiceWorker());
    expect(container.register).not.toHaveBeenCalled();
    expect(result.current.updateReady).toBe(false);
  });

  it("reports a worker already waiting, and hands control to it", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const worker = new FakeWorker();
    worker.state = "installed";
    const { container } = installFakeContainer(worker);
    const { result } = renderHook(() => useServiceWorker());
    await waitFor(() => expect(result.current.updateReady).toBe(true));
    expect(container.register).toHaveBeenCalledWith("/sw.js");
    act(() => result.current.applyUpdate());
    expect(worker.postMessage).toHaveBeenCalledWith("SKIP_WAITING");
  });

  it("reports an update found later, once it is installed", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const { reg } = installFakeContainer();
    const { result } = renderHook(() => useServiceWorker());
    await waitFor(() => expect(reg.update).toBeDefined());
    await act(async () => {
      await Promise.resolve();
    });
    const worker = new FakeWorker();
    reg.installing = worker;
    act(() => {
      reg.dispatchEvent(new Event("updatefound"));
    });
    expect(result.current.updateReady).toBe(false);
    act(() => {
      worker.state = "installed";
      worker.dispatchEvent(new Event("statechange"));
    });
    expect(result.current.updateReady).toBe(true);
  });

  it("reloads once when the new worker takes over", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const reload = vi.fn();
    vi.spyOn(window, "location", "get").mockReturnValue({ reload } as unknown as Location);
    const { container } = installFakeContainer();
    renderHook(() => useServiceWorker());
    act(() => {
      container.dispatchEvent(new Event("controllerchange"));
      container.dispatchEvent(new Event("controllerchange"));
    });
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
