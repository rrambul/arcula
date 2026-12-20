import { Test, TestingModule } from "@nestjs/testing";
import { DetectAnomaliesUseCase } from "./detect-anomalies.use-case";
import { ANOMALY_DAO, type IAnomalyDao } from "../daos/anomaly.dao.interface";
import { AI_PROVIDER, type IAiProvider } from "../../../../infrastructure/ai/ai-provider.interface";

describe("DetectAnomaliesUseCase", () => {
  let useCase: DetectAnomaliesUseCase;
  let dao: jest.Mocked<IAnomalyDao>;
  let mockAi: jest.Mocked<IAiProvider>;
  const userId = "user-1";

  const tx = (
    id: string,
    title: string,
    amount: number,
    categoryId = "c1",
    categoryName = "Food",
  ) => ({
    id,
    title,
    amount,
    categoryId,
    categoryName,
  });

  const aiOk = (text: string) => ({
    text,
    usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheCreationTokens: 0 },
  });

  // Two reads: the month tx (with category), and the history tx (amount+categoryId).
  function setup(
    monthTx: ReturnType<typeof tx>[],
    historyTx: { amount: number; categoryId: string }[],
  ) {
    dao.listMonthExpenses.mockResolvedValue(monthTx);
    dao.listPriorExpenses.mockResolvedValue(historyTx);
  }

  beforeEach(async () => {
    dao = { listMonthExpenses: jest.fn(), listPriorExpenses: jest.fn() };
    mockAi = {
      isEnabled: jest.fn().mockReturnValue(false),
      complete: jest.fn(),
      completeWithTools: jest.fn(),
      completeWithImage: jest.fn(),
      info: jest.fn().mockReturnValue({ vision: true }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DetectAnomaliesUseCase,
        { provide: ANOMALY_DAO, useValue: dao },
        { provide: AI_PROVIDER, useValue: mockAi },
      ],
    }).compile();

    useCase = module.get(DetectAnomaliesUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("returns no anomalies (and skips AI) when nothing is flagged", async () => {
    setup([tx("t1", "Coffee", 10)], [{ amount: 10, categoryId: "c1" }]);
    const result = await useCase.execute(userId, "2026-06");
    expect(result.anomalies).toEqual([]);
    expect(mockAi.complete).not.toHaveBeenCalled();
  });

  it("flags a duplicate charge (same title + amount, twice in the month)", async () => {
    setup([tx("t1", "Spotify", 20), tx("t2", "Spotify", 20)], []);
    const result = await useCase.execute(userId, "2026-06");
    const dup = result.anomalies.find((a) => a.type === "duplicate");
    expect(dup).toBeDefined();
    expect(dup!.transactionId).toBe("t2");
    expect(dup!.severity).toBe("warning");
  });

  it("flags an amount more than 2x the category average", async () => {
    setup(
      [tx("t1", "Big dinner", 300)],
      [
        { amount: 100, categoryId: "c1" },
        { amount: 100, categoryId: "c1" },
      ],
    );
    const result = await useCase.execute(userId, "2026-06");
    const high = result.anomalies.find((a) => a.type === "high_amount");
    expect(high).toBeDefined();
    expect(high!.transactionId).toBe("t1");
    expect(high!.severity).toBe("info");
  });

  it("does not flag an amount only marginally above average", async () => {
    setup([tx("t1", "Lunch", 120)], [{ amount: 100, categoryId: "c1" }]);
    const result = await useCase.execute(userId, "2026-06");
    expect(result.anomalies).toEqual([]);
  });

  it("uses fallback messages in Portuguese when AI is disabled", async () => {
    setup([tx("t1", "Spotify", 20), tx("t2", "Spotify", 20)], []);
    const result = await useCase.execute(userId, "2026-06", "pt-BR");
    expect(result.anomalies[0]!.message).toContain("duplicada");
  });

  describe("with AI enabled", () => {
    beforeEach(() => mockAi.isEnabled.mockReturnValue(true));

    it("refines candidates with the fast model and drops rejected ones", async () => {
      setup(
        [tx("t1", "Spotify", 20), tx("t2", "Spotify", 20), tx("t3", "Big dinner", 300)],
        [{ amount: 100, categoryId: "c1" }],
      );
      // candidate index 0 = duplicate t2, index 1 = high_amount t3 (avg 100, 300 > 200)
      mockAi.complete.mockResolvedValue(
        aiOk(
          '[{"index":0,"keep":true,"severity":"warning","message":"Looks like a duplicate."},{"index":1,"keep":false}]',
        ),
      );
      const result = await useCase.execute(userId, "2026-06");
      expect(mockAi.complete).toHaveBeenCalledWith(expect.objectContaining({ role: "fast" }));
      expect(result.anomalies).toHaveLength(1);
      expect(result.anomalies[0]!.message).toBe("Looks like a duplicate.");
    });

    it("keeps candidates the model omitted a decision for", async () => {
      setup([tx("t1", "Spotify", 20), tx("t2", "Spotify", 20)], []);
      mockAi.complete.mockResolvedValue(aiOk("[]"));
      const result = await useCase.execute(userId, "2026-06");
      expect(result.anomalies).toHaveLength(1);
    });

    it("falls back to deterministic output when AI returns unparseable text", async () => {
      setup([tx("t1", "Spotify", 20), tx("t2", "Spotify", 20)], []);
      mockAi.complete.mockResolvedValue(aiOk("not json"));
      const result = await useCase.execute(userId, "2026-06");
      expect(result.anomalies).toHaveLength(1);
      // No locale given: the fallback message is in the default locale, pt-BR.
      expect(result.anomalies[0]!.message).toContain("duplicada");
    });
  });

  // The prior-window start is computed with a year-rollover ternary; if it ever regresses,
  // Jan/Feb/Mar ask for history that starts after the month itself, every category average
  // collapses to 0 and the high-amount detector goes dark without erroring.
  describe("prior-window bounds around the year boundary", () => {
    const dated = (id: string, title: string, amount: number, date: string, categoryId = "c1") => ({
      ...tx(id, title, amount, categoryId),
      date: new Date(date),
    });

    // One dated ledger served through the actual window the use case asks for, so a wrong
    // window shows up as a missing anomaly rather than only as a wrong argument.
    function ledger(rows: ReturnType<typeof dated>[]) {
      dao.listMonthExpenses.mockImplementation((_userId, { start, end }) =>
        Promise.resolve(rows.filter((r) => r.date >= start && r.date <= end)),
      );
      dao.listPriorExpenses.mockImplementation((_userId, { start, before }) =>
        Promise.resolve(rows.filter((r) => r.date >= start && r.date < before)),
      );
    }

    const windowFor = (kind: "month" | "history") =>
      (kind === "history" ? dao.listPriorExpenses : dao.listMonthExpenses).mock.calls[0]![1];

    const flagged = (result: { anomalies: { transactionId: string; type: string }[] }) =>
      result.anomalies.map((a) => `${a.transactionId}:${a.type}`);

    it("averages January against October-December of the previous year", async () => {
      ledger([
        dated("h-sep", "Market", 1000, "2025-09-20T12:00:00.000Z"),
        dated("h-oct", "Market", 100, "2025-10-20T12:00:00.000Z"),
        dated("h-nov", "Market", 100, "2025-11-20T12:00:00.000Z"),
        dated("h-dec", "Market", 100, "2025-12-20T12:00:00.000Z"),
        dated("t1", "Market haul", 300, "2026-01-10T12:00:00.000Z"),
        dated("t2", "Market run", 150, "2026-01-12T12:00:00.000Z"),
      ]);

      const result = await useCase.execute(userId, "2026-01");

      expect(windowFor("history")).toEqual({
        start: new Date(Date.UTC(2025, 9, 1)),
        before: new Date(Date.UTC(2026, 0, 1)),
      });
      // History stops exactly where the month starts, so January never averages against itself.
      expect(windowFor("month")).toEqual({
        start: new Date(Date.UTC(2026, 0, 1)),
        end: new Date(Date.UTC(2026, 0, 31, 23, 59, 59, 999)),
      });
      // Average 100 across Oct-Dec: 300 clears 2x, 150 does not, and September is out of the window
      // (it would lift the average to 325 and silence t1).
      expect(flagged(result)).toEqual(["t1:high_amount"]);
    });

    it("averages February against November-January, leaving October behind", async () => {
      ledger([
        dated("h-oct", "Market", 1000, "2025-10-20T12:00:00.000Z"),
        dated("h-nov", "Market", 100, "2025-11-20T12:00:00.000Z"),
        dated("h-dec", "Market", 100, "2025-12-20T12:00:00.000Z"),
        dated("h-jan", "Market", 100, "2026-01-20T12:00:00.000Z"),
        dated("t1", "Market haul", 300, "2026-02-10T12:00:00.000Z"),
        dated("t2", "Market run", 150, "2026-02-12T12:00:00.000Z"),
      ]);

      const result = await useCase.execute(userId, "2026-02");

      expect(windowFor("history")).toEqual({
        start: new Date(Date.UTC(2025, 10, 1)),
        before: new Date(Date.UTC(2026, 1, 1)),
      });
      expect(flagged(result)).toEqual(["t1:high_amount"]);
    });

    it("averages March against December-February, leaving November behind", async () => {
      ledger([
        dated("h-nov", "Market", 1000, "2025-11-20T12:00:00.000Z"),
        dated("h-dec", "Market", 100, "2025-12-20T12:00:00.000Z"),
        dated("h-jan", "Market", 100, "2026-01-20T12:00:00.000Z"),
        dated("h-feb", "Market", 100, "2026-02-20T12:00:00.000Z"),
        dated("t1", "Market haul", 300, "2026-03-10T12:00:00.000Z"),
        dated("t2", "Market run", 150, "2026-03-12T12:00:00.000Z"),
      ]);

      const result = await useCase.execute(userId, "2026-03");

      expect(windowFor("history")).toEqual({
        start: new Date(Date.UTC(2025, 11, 1)),
        before: new Date(Date.UTC(2026, 2, 1)),
      });
      expect(flagged(result)).toEqual(["t1:high_amount"]);
    });

    it("stays inside the current year from April on, leaving December behind", async () => {
      ledger([
        dated("h-dec", "Market", 1000, "2025-12-20T12:00:00.000Z"),
        dated("h-jan", "Market", 100, "2026-01-20T12:00:00.000Z"),
        dated("h-feb", "Market", 100, "2026-02-20T12:00:00.000Z"),
        dated("h-mar", "Market", 100, "2026-03-20T12:00:00.000Z"),
        dated("t1", "Market haul", 300, "2026-04-10T12:00:00.000Z"),
        dated("t2", "Market run", 150, "2026-04-12T12:00:00.000Z"),
      ]);

      const result = await useCase.execute(userId, "2026-04");

      expect(windowFor("history")).toEqual({
        start: new Date(Date.UTC(2026, 0, 1)),
        before: new Date(Date.UTC(2026, 3, 1)),
      });
      expect(flagged(result)).toEqual(["t1:high_amount"]);
    });

    it("keeps flagging duplicates in January even though they never depend on history", async () => {
      ledger([
        dated("t1", "Spotify", 20, "2026-01-05T12:00:00.000Z"),
        dated("t2", "Spotify", 20, "2026-01-06T12:00:00.000Z"),
      ]);

      const result = await useCase.execute(userId, "2026-01");

      expect(flagged(result)).toEqual(["t2:duplicate"]);
    });
  });
});
