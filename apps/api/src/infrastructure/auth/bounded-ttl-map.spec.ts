import { BoundedTtlMap } from "./bounded-ttl-map";

describe("BoundedTtlMap", () => {
  it("returns live entries and drops expired ones on read", () => {
    const map = new BoundedTtlMap<{ expiresAt: number }>(10);
    map.set("a", { expiresAt: 100 }, 0);
    expect(map.get("a", 50)).toEqual({ expiresAt: 100 });
    expect(map.get("a", 100)).toBeUndefined();
    expect(map.size).toBe(0);
    expect(map.get("missing")).toBeUndefined();
  });

  it("sweeps expired entries before evicting live ones at the cap", () => {
    const map = new BoundedTtlMap<{ expiresAt: number }>(3);
    map.set("expired", { expiresAt: 10 }, 0);
    map.set("live-1", { expiresAt: 1000 }, 0);
    map.set("live-2", { expiresAt: 1000 }, 0);
    expect(map.size).toBe(3);

    map.set("new", { expiresAt: 1000 }, 500);

    expect(map.size).toBe(3);
    expect(map.get("expired", 500)).toBeUndefined();
    expect(map.get("live-1", 500)).toBeDefined();
    expect(map.get("live-2", 500)).toBeDefined();
    expect(map.get("new", 500)).toBeDefined();
  });

  it("evicts the oldest-inserted live entries when the sweep is not enough", () => {
    const map = new BoundedTtlMap<{ expiresAt: number }>(2);
    map.set("a", { expiresAt: 1000 }, 0);
    map.set("b", { expiresAt: 1000 }, 0);
    map.set("c", { expiresAt: 1000 }, 0);

    expect(map.size).toBe(2);
    expect(map.get("a", 0)).toBeUndefined();
    expect(map.get("b", 0)).toBeDefined();
    expect(map.get("c", 0)).toBeDefined();
  });

  it("moves a re-set key to the newest position", () => {
    const map = new BoundedTtlMap<{ expiresAt: number }>(2);
    map.set("a", { expiresAt: 1000 }, 0);
    map.set("b", { expiresAt: 1000 }, 0);
    map.set("a", { expiresAt: 2000 }, 0); // refresh → 'b' is now the oldest
    map.set("c", { expiresAt: 1000 }, 0);

    expect(map.get("b", 0)).toBeUndefined();
    expect(map.get("a", 0)).toEqual({ expiresAt: 2000 });
    expect(map.get("c", 0)).toBeDefined();
  });

  it("delete removes an entry", () => {
    const map = new BoundedTtlMap<{ expiresAt: number }>(2);
    map.set("a", { expiresAt: 1000 }, 0);
    map.delete("a");
    expect(map.size).toBe(0);
  });
});
