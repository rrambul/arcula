import { randomBytes } from "crypto";
import { gzipSync } from "zlib";
import {
  DELEGATE,
  RESTORE_ORDER,
  parseSnapshot,
  restore,
  sortInvestmentsParentsFirst,
  type RestorePrisma,
  type Snapshot,
} from "./restore-snapshot";
import { BACKUP_TABLES } from "./backup.service";
import { encryptSnapshot } from "./snapshot-crypto";

function emptySnapshot(): Snapshot {
  return { version: 1, tables: {} };
}

/** A fake Prisma with one createMany mock per delegate, recording global call order. */
function makePrisma() {
  const callOrder: string[] = [];
  const prisma: Record<string, { createMany: jest.Mock }> = {};
  for (const [table, delegateName] of Object.entries(DELEGATE)) {
    prisma[delegateName] = {
      createMany: jest.fn(async ({ data }: { data: unknown[] }) => {
        callOrder.push(table);
        return { count: data.length };
      }),
    };
  }
  return { prisma: prisma as unknown as RestorePrisma, raw: prisma, callOrder };
}

describe("restore-snapshot", () => {
  describe("parseSnapshot", () => {
    const snapshot = { version: 1, tables: { profiles: [{ id: "p1" }] } };

    it("gunzips .gz files before parsing", () => {
      const raw = gzipSync(Buffer.from(JSON.stringify(snapshot), "utf8"));
      expect(parseSnapshot("arcula-2026.json.gz", raw)).toEqual(snapshot);
    });

    it("parses plain JSON files directly", () => {
      const raw = Buffer.from(JSON.stringify(snapshot), "utf8");
      expect(parseSnapshot("arcula-2026.json", raw)).toEqual(snapshot);
    });

    it("decrypts .enc files with BACKUP_ENCRYPTION_KEY, then gunzips", () => {
      const key = randomBytes(32);
      const gz = gzipSync(Buffer.from(JSON.stringify(snapshot), "utf8"));
      const enc = encryptSnapshot(gz, key);

      expect(parseSnapshot("arcula-2026.json.gz.enc", enc, key.toString("hex"))).toEqual(snapshot);
      expect(parseSnapshot("arcula-2026.json.gz.enc", enc, key.toString("base64"))).toEqual(
        snapshot,
      );
    });

    it("refuses an .enc file without a key, and fails on the wrong key", () => {
      const key = randomBytes(32);
      const enc = encryptSnapshot(gzipSync(Buffer.from("{}")), key);

      expect(() => parseSnapshot("arcula.json.gz.enc", enc)).toThrow(/BACKUP_ENCRYPTION_KEY/);
      expect(() => parseSnapshot("arcula.json.gz.enc", enc, "")).toThrow(/BACKUP_ENCRYPTION_KEY/);
      expect(() =>
        parseSnapshot("arcula.json.gz.enc", enc, randomBytes(32).toString("hex")),
      ).toThrow();
    });

    it("ignores the key for plain files", () => {
      const raw = gzipSync(Buffer.from(JSON.stringify(snapshot), "utf8"));
      expect(parseSnapshot("arcula-2026.json.gz", raw, randomBytes(32).toString("hex"))).toEqual(
        snapshot,
      );
    });
  });

  describe("table sets", () => {
    it("restores exactly the tables BackupService dumps", () => {
      expect([...RESTORE_ORDER].sort()).toEqual([...BACKUP_TABLES].sort());
    });

    it("maps every restored table to a Prisma delegate", () => {
      expect(Object.keys(DELEGATE).sort()).toEqual([...RESTORE_ORDER].sort());
    });

    it("orders parents before children (FK dependencies)", () => {
      const pos = (t: string) => RESTORE_ORDER.indexOf(t as (typeof RESTORE_ORDER)[number]);
      // children after the tables they reference
      expect(pos("categories")).toBeGreaterThan(pos("profiles"));
      expect(pos("budgetGroupMonthlyTargets")).toBeGreaterThan(pos("budgetGroups"));
      expect(pos("transactions")).toBeGreaterThan(pos("categories"));
      expect(pos("transactions")).toBeGreaterThan(pos("creditCards"));
      expect(pos("transactions")).toBeGreaterThan(pos("funds"));
      expect(pos("transactions")).toBeGreaterThan(pos("installmentPurchases"));
      expect(pos("investmentMovements")).toBeGreaterThan(pos("investments"));
      expect(pos("purchaseWishlistItems")).toBeGreaterThan(pos("funds"));
      expect(pos("purchaseWishlistItems")).toBeGreaterThan(pos("purchaseLists"));
      expect(pos("purchaseListItems")).toBeGreaterThan(pos("purchaseLists"));
      expect(pos("chatThreads")).toBeGreaterThan(pos("profiles"));
      expect(pos("chatMessages")).toBeGreaterThan(pos("chatThreads"));
      expect(pos("assistantMemories")).toBeGreaterThan(pos("chatThreads"));
    });

    it("never includes the transient proposed_actions queue", () => {
      expect(RESTORE_ORDER).not.toContain("proposedActions");
      expect(BACKUP_TABLES).not.toContain("proposedActions");
    });
  });

  describe("sortInvestmentsParentsFirst", () => {
    it("moves rows with parentId after rows without one", () => {
      const rows = [
        { id: "child-1", parentId: "root-1" },
        { id: "root-1", parentId: null },
        { id: "child-2", parentId: "root-2" },
        { id: "root-2", parentId: null },
      ];
      const sorted = sortInvestmentsParentsFirst(rows);
      expect(sorted.map((r) => r.id)).toEqual(["root-1", "root-2", "child-1", "child-2"]);
      // input untouched
      expect(rows[0]!.id).toBe("child-1");
    });
  });

  describe("restore", () => {
    it("inserts tables in FK order with skipDuplicates and reports counts", async () => {
      const { prisma, raw, callOrder } = makePrisma();
      const snapshot = emptySnapshot();
      for (const table of RESTORE_ORDER) snapshot.tables[table] = [{ id: `${table}-1` }];
      const log = jest.fn();

      const counts = await restore(prisma, snapshot, log);

      expect(callOrder).toEqual([...RESTORE_ORDER]);
      expect(raw.profile!.createMany).toHaveBeenCalledWith({
        data: [{ id: "profiles-1" }],
        skipDuplicates: true,
      });
      expect(counts.transactions).toEqual({ inserted: 1, total: 1 });
      expect(log).toHaveBeenCalledWith("- transactions: 1/1");
    });

    it("skips empty or missing tables without calling createMany", async () => {
      const { prisma, raw } = makePrisma();
      const snapshot = emptySnapshot();
      snapshot.tables.profiles = []; // present but empty
      const log = jest.fn();

      const counts = await restore(prisma, snapshot, log);

      for (const delegate of Object.values(raw)) {
        expect(delegate.createMany).not.toHaveBeenCalled();
      }
      expect(counts.profiles).toEqual({ inserted: 0, total: 0 });
      expect(log).toHaveBeenCalledWith("- profiles: 0");
      expect(log).toHaveBeenCalledWith("- feedback: 0");
    });

    it("inserts investment parents before children", async () => {
      const { prisma, raw } = makePrisma();
      const snapshot = emptySnapshot();
      snapshot.tables.investments = [
        { id: "child", parentId: "root" },
        { id: "root", parentId: null },
      ];

      await restore(prisma, snapshot, jest.fn());

      const { data } = raw.investment!.createMany.mock.calls[0]![0] as { data: { id: string }[] };
      expect(data.map((r) => r.id)).toEqual(["root", "child"]);
    });

    it("surfaces partial createMany counts (skipDuplicates re-runs)", async () => {
      const { prisma, raw } = makePrisma();
      raw.category!.createMany.mockResolvedValue({ count: 1 });
      const snapshot = emptySnapshot();
      snapshot.tables.categories = [{ id: "c1" }, { id: "c2" }, { id: "c3" }];
      const log = jest.fn();

      const counts = await restore(prisma, snapshot, log);

      expect(counts.categories).toEqual({ inserted: 1, total: 3 });
      expect(log).toHaveBeenCalledWith("- categories: 1/3");
    });

    it("logs to console.log by default", async () => {
      const spy = jest.spyOn(console, "log").mockImplementation(() => undefined);
      try {
        await restore(makePrisma().prisma, emptySnapshot());
        expect(spy).toHaveBeenCalledWith("- profiles: 0");
      } finally {
        spy.mockRestore();
      }
    });

    it("throws when a Prisma delegate is missing", async () => {
      const snapshot = emptySnapshot();
      snapshot.tables.profiles = [{ id: "p1" }];
      await expect(restore({}, snapshot, jest.fn())).rejects.toThrow(
        /Missing Prisma delegate for table "profiles"/,
      );
    });
  });
});
