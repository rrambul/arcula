import { Logger } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";
import { CategoryType } from "@arcula/shared-types";
import { PreviewImportUseCase } from "./preview-import.use-case";
import {
  CATEGORY_REPOSITORY,
  type ICategoryRepository,
} from "../../../categories/domain/repositories/category.repository.interface";
import { CategoryEntity } from "../../../categories/domain/entities/category.entity";
import { IMPORT_PREVIEW_DAO, type IImportPreviewDao } from "../daos/import-preview.dao.interface";
import { AI_PROVIDER, type IAiProvider } from "../../../../infrastructure/ai/ai-provider.interface";

describe("PreviewImportUseCase", () => {
  let useCase: PreviewImportUseCase;
  let categoryRepo: Pick<jest.Mocked<ICategoryRepository>, "findAllByUserId">;
  let dao: jest.Mocked<IImportPreviewDao>;
  let mockAi: jest.Mocked<IAiProvider>;
  const userId = "user-1";

  const category = (id: string, name: string, type: CategoryType) =>
    new CategoryEntity({
      id,
      userId,
      budgetGroupId: null,
      name,
      type,
      icon: null,
      color: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

  const categories = [
    category("c1", "Groceries", CategoryType.EXPENSE),
    category("c2", "Transport", CategoryType.EXPENSE),
    category("c3", "Salary", CategoryType.RECEIVABLE),
  ];

  const aiOk = (text: string) => ({
    text,
    usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheCreationTokens: 0 },
  });

  beforeEach(async () => {
    categoryRepo = { findAllByUserId: jest.fn().mockResolvedValue(categories) };
    dao = { listTransactionsInRange: jest.fn().mockResolvedValue([]) };
    mockAi = {
      isEnabled: jest.fn().mockReturnValue(true),
      complete: jest.fn(),
      completeWithTools: jest.fn(),
      completeWithImage: jest.fn(),
      info: jest.fn().mockReturnValue({ vision: true }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PreviewImportUseCase,
        { provide: CATEGORY_REPOSITORY, useValue: categoryRepo },
        { provide: IMPORT_PREVIEW_DAO, useValue: dao },
        { provide: AI_PROVIDER, useValue: mockAi },
      ],
    }).compile();

    useCase = module.get(PreviewImportUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("parses a semicolon/comma-decimal CSV heuristically when AI is disabled", async () => {
    mockAi.isEnabled.mockReturnValue(false);
    const csv =
      "data;descricao;valor\n" +
      "2026-06-01;NETSHOES PARCELA 03/10;-50,00\n" +
      "2026-06-02;UBER TRIP;-23,90\n" +
      "2026-06-03;PIX RECEBIDO;100,00";

    const result = await useCase.execute(userId, { csv });

    expect(mockAi.complete).not.toHaveBeenCalled();
    expect(result.aiAssisted).toBe(false);
    expect(result.rows).toHaveLength(3);

    expect(result.rows[0]).toMatchObject({
      title: "NETSHOES",
      amount: 50,
      type: "EXPENSE",
      installment: { number: 3, total: 10 },
      suggestedCategoryId: null,
    });
    expect(result.rows[1]).toMatchObject({ title: "UBER TRIP", amount: 23.9, type: "EXPENSE" });
    expect(result.rows[2]).toMatchObject({
      title: "PIX RECEBIDO",
      amount: 100,
      type: "RECEIVABLE",
    });
  });

  it("uses the AI column mapping and batch categories when AI is enabled", async () => {
    const csv =
      "date,title,amount\n2026-06-01,NETSHOES PARCELA 03/10,50.00\n2026-06-02,UBER TRIP,23.90";
    mockAi.complete
      .mockResolvedValueOnce(
        aiOk(
          '{"hasHeader":true,"dateIndex":0,"descriptionIndex":1,"amountIndex":2,"dateFormat":"YYYY-MM-DD","decimalSeparator":".","negativeIsExpense":false,"cardName":"Nubank","cardBrand":"Mastercard"}',
        ),
      )
      .mockResolvedValueOnce(aiOk('{"NETSHOES":"c1","UBER TRIP":"c2"}'));

    const result = await useCase.execute(userId, { csv });

    expect(mockAi.complete).toHaveBeenCalledTimes(2);
    expect(mockAi.complete.mock.calls[0]![0]).toMatchObject({ role: "smart" });
    expect(mockAi.complete.mock.calls[1]![0]).toMatchObject({ role: "fast" });

    expect(result.aiAssisted).toBe(true);
    expect(result.detectedCard).toEqual({ name: "Nubank", brand: "Mastercard" });
    expect(result.rows[0]).toMatchObject({
      title: "NETSHOES",
      amount: 50,
      type: "EXPENSE",
      suggestedCategoryId: "c1",
      suggestedCategoryName: "Groceries",
      installment: { number: 3, total: 10 },
    });
    expect(result.rows[1]).toMatchObject({
      suggestedCategoryId: "c2",
      suggestedCategoryName: "Transport",
    });
  });

  it("does not apply a category whose type mismatches the row (income vs expense)", async () => {
    const csv = "date,title,amount\n2026-06-03,PIX RECEBIDO,100.00";
    mockAi.complete
      .mockResolvedValueOnce(
        aiOk(
          '{"hasHeader":true,"dateIndex":0,"descriptionIndex":1,"amountIndex":2,"dateFormat":"YYYY-MM-DD","decimalSeparator":".","negativeIsExpense":true,"cardName":null,"cardBrand":null}',
        ),
      )
      // c1 is an EXPENSE category but the row is income → suggestion must be dropped
      .mockResolvedValueOnce(aiOk('{"PIX RECEBIDO":"c1"}'));

    const result = await useCase.execute(userId, { csv });

    expect(result.rows[0]!.type).toBe("RECEIVABLE");
    expect(result.rows[0]!.suggestedCategoryId).toBeNull();
  });

  it("flags rows that already exist as duplicates", async () => {
    mockAi.isEnabled.mockReturnValue(false);
    dao.listTransactionsInRange.mockResolvedValue([
      { date: new Date("2026-06-02T00:00:00.000Z"), amount: 23.9, title: "UBER TRIP" },
    ]);
    const csv = "data;descricao;valor\n2026-06-02;UBER TRIP;-23,90\n2026-06-04;PADARIA;-10,00";

    const result = await useCase.execute(userId, { csv });

    // The ledger is read once, from the first parsed day to the end of the last.
    expect(dao.listTransactionsInRange).toHaveBeenCalledWith(userId, {
      start: new Date("2026-06-02T00:00:00.000Z"),
      end: new Date("2026-06-04T23:59:59.999Z"),
    });
    expect(result.rows[0]).toMatchObject({ title: "UBER TRIP", duplicate: true });
    expect(result.rows[1]).toMatchObject({ title: "PADARIA", duplicate: false });
  });

  it("falls back to the heuristic mapping when the AI mapping is unparseable", async () => {
    mockAi.complete
      .mockResolvedValueOnce(aiOk("not json at all"))
      .mockResolvedValueOnce(aiOk("{}"));
    const csv = "data;descricao;valor\n2026-06-01;MERCADO;-12,34";

    const result = await useCase.execute(userId, { csv });

    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]).toMatchObject({ title: "MERCADO", amount: 12.34, type: "EXPENSE" });
  });

  it("returns a warning and no rows for an empty file", async () => {
    const result = await useCase.execute(userId, { csv: "\n" });
    expect(result.rows).toEqual([]);
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  /**
   * The date parser decides what day every imported row lands on. It had no
   * coverage at all, and the DD/MM vs MM/DD branch is the one that silently
   * rewrites a whole statement: pt-BR files say 03/04 for 3 April, US-shaped
   * ones say 3 April is 04/03.
   */
  describe("date parsing", () => {
    const mapWith = (dateFormat: string) =>
      aiOk(
        JSON.stringify({
          hasHeader: true,
          dateIndex: 0,
          descriptionIndex: 1,
          amountIndex: 2,
          dateFormat,
          decimalSeparator: ".",
          negativeIsExpense: true,
          cardName: null,
          cardBrand: null,
        }),
      );

    /** Runs one date cell through the real pipeline and returns the parsed row (or undefined). */
    const parseOne = async (rawDate: string, dateFormat = "DD/MM/YYYY") => {
      mockAi.complete.mockResolvedValueOnce(mapWith(dateFormat)).mockResolvedValueOnce(aiOk("{}"));
      const result = await useCase.execute(userId, {
        csv: `date,title,amount\n${rawDate},MERCADO,-12.34`,
      });
      return result.rows[0];
    };

    it("reads the same 03/04 as April 3rd under DD/MM and March 4th under MM/DD", async () => {
      expect((await parseOne("03/04/2026", "DD/MM/YYYY"))?.date).toBe("2026-04-03");
      jest.clearAllMocks();
      categoryRepo.findAllByUserId.mockResolvedValue(categories);
      dao.listTransactionsInRange.mockResolvedValue([]);
      mockAi.isEnabled.mockReturnValue(true);
      expect((await parseOne("03/04/2026", "MM/DD/YYYY"))?.date).toBe("2026-03-04");
    });

    it("zero-pads a single-digit ISO month and day", async () => {
      expect((await parseOne("2026-6-1", "YYYY-MM-DD"))?.date).toBe("2026-06-01");
    });

    it("honours a year-first format when the separator is not a dash", async () => {
      expect((await parseOne("2026.4.3", "YYYY-MM-DD"))?.date).toBe("2026-04-03");
    });

    it("accepts dot and dash separators as well as slashes", async () => {
      expect((await parseOne("03.04.2026"))?.date).toBe("2026-04-03");
      jest.clearAllMocks();
      categoryRepo.findAllByUserId.mockResolvedValue(categories);
      dao.listTransactionsInRange.mockResolvedValue([]);
      mockAi.isEnabled.mockReturnValue(true);
      expect((await parseOne("03-04-2026"))?.date).toBe("2026-04-03");
    });

    it("expands a two-digit year into the 2000s", async () => {
      expect((await parseOne("03/04/26"))?.date).toBe("2026-04-03");
    });

    it.each([
      ["fewer than three parts", "03/2026"],
      ["a month past 12", "03/13/2026"],
      ["a day past 31", "32/01/2026"],
      ["a year that is not four digits", "03/04/20267"],
      ["an empty date cell", ""],
      ["a non-numeric date", "sem data/aqui/agora"],
    ])("drops a row with %s rather than inventing a date", async (_label, rawDate) => {
      expect(await parseOne(rawDate)).toBeUndefined();
    });
  });

  describe("amount parsing", () => {
    it("drops a row whose amount has no digits at all", async () => {
      mockAi.isEnabled.mockReturnValue(false);
      const result = await useCase.execute(userId, {
        csv: "data;descricao;valor\n03/04/2026;MERCADO;R$\n03/04/2026;PADARIA;-",
      });
      expect(result.rows).toEqual([]);
    });

    it("strips thousands separators before reading a comma-decimal amount", async () => {
      mockAi.isEnabled.mockReturnValue(false);
      const result = await useCase.execute(userId, {
        csv: "data;descricao;valor\n03/04/2026;MERCADO;-1.234,56",
      });
      expect(result.rows[0]).toMatchObject({ amount: 1234.56, type: "EXPENSE" });
    });

    // A dot-decimal export (Nubank's) once came back 100 times too big: the
    // heuristic and a local model both said "," and "23.90" was read as 2390.
    it("reads dot-decimal amounts when AI is off, though the guess says comma", async () => {
      mockAi.isEnabled.mockReturnValue(false);
      const result = await useCase.execute(userId, {
        csv: "Data,Descrição,Valor\n02/12/2026,UBER *TRIP,-23.90\n09/12/2026,PIX RECEBIDO,150.00",
      });
      expect(result.rows.map((r) => r.amount)).toEqual([23.9, 150]);
    });

    it("trusts the amounts over a model that names the wrong separator", async () => {
      mockAi.complete.mockResolvedValueOnce(
        aiOk(
          '{"hasHeader":true,"dateIndex":0,"descriptionIndex":1,"amountIndex":2,"dateFormat":"DD/MM/YYYY","decimalSeparator":",","negativeIsExpense":true,"cardName":null,"cardBrand":null}',
        ),
      );
      mockAi.complete.mockResolvedValue(aiOk("[]"));
      const result = await useCase.execute(userId, {
        csv: "Data,Descrição,Valor\n02/12/2026,UBER *TRIP,-23.90\n06/12/2026,POSTO SHELL,-210.00",
      });
      expect(result.rows.map((r) => r.amount)).toEqual([23.9, 210]);
    });
  });

  /**
   * A 2000-line annual statement must come back cut *and* labelled — silently
   * dropping half the history is how a whole year of spending goes missing.
   */
  describe("row cap", () => {
    it("keeps the first 1000 rows of an oversized statement and says it truncated", async () => {
      mockAi.isEnabled.mockReturnValue(false);
      const lines = Array.from(
        { length: 1001 },
        (_unused, i) => `03/04/2026;LINHA ${i + 1};-${i + 1},00`,
      );
      const csv = ["data;descricao;valor", ...lines].join("\n");

      const result = await useCase.execute(userId, { csv });

      expect(result.rows).toHaveLength(1000);
      // The *first* 1000, not the last — the cut is at the tail.
      expect(result.rows[0]).toMatchObject({ title: "LINHA 1", amount: 1 });
      expect(result.rows[999]).toMatchObject({ title: "LINHA 1000", amount: 1000 });
      expect(result.warnings).toEqual(["Only the first 1000 rows were imported."]);
    });
  });

  /**
   * The model is a best-effort helper here: when a call to it throws, the
   * import must degrade, never 500. These two catches are the difference
   * between "we guessed the columns" and "your statement failed to open".
   */
  describe("AI failure fallbacks", () => {
    afterEach(() => jest.restoreAllMocks());

    it("falls back to the heuristic mapping when the mapping call throws", async () => {
      const warn = jest.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
      mockAi.complete
        .mockRejectedValueOnce(new Error("overloaded_error"))
        .mockResolvedValueOnce(aiOk('{"MERCADO":"c1"}'));
      const csv = "data;descricao;valor\n03/04/2026;MERCADO;-1.234,56";

      const result = await useCase.execute(userId, { csv });

      // Heuristic defaults took over: DD/MM dates, comma decimals, negative = expense.
      expect(result.rows).toHaveLength(1);
      expect(result.rows[0]).toMatchObject({
        date: "2026-04-03",
        title: "MERCADO",
        amount: 1234.56,
        type: "EXPENSE",
        suggestedCategoryId: "c1",
      });
      expect(result.detectedCard).toBeNull();
      // Logged for us, not surfaced to the user — the import still worked.
      expect(warn).toHaveBeenCalledWith(expect.stringContaining("overloaded_error"));
      expect(result.warnings).toEqual([]);
    });

    it("leaves only the failed categorization chunk uncategorized", async () => {
      jest.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
      // 62 unique titles => two chunks of 60 + 2; the first chunk blows up.
      const lines = Array.from(
        { length: 62 },
        (_unused, i) => `2026-06-01,MERCADO ${i + 1},-12.34`,
      );
      const csv = ["date,title,amount", ...lines].join("\n");
      mockAi.complete
        .mockResolvedValueOnce(
          aiOk(
            '{"hasHeader":true,"dateIndex":0,"descriptionIndex":1,"amountIndex":2,"dateFormat":"YYYY-MM-DD","decimalSeparator":".","negativeIsExpense":true,"cardName":null,"cardBrand":null}',
          ),
        )
        .mockRejectedValueOnce(new Error("rate_limit_error"))
        .mockResolvedValueOnce(aiOk('{"MERCADO 61":"c1","MERCADO 62":"c1"}'));

      const result = await useCase.execute(userId, { csv });

      expect(mockAi.complete).toHaveBeenCalledTimes(3);
      expect(result.rows).toHaveLength(62);
      expect(result.rows.slice(0, 60).every((r) => r.suggestedCategoryId === null)).toBe(true);
      expect(result.rows[60]).toMatchObject({
        title: "MERCADO 61",
        suggestedCategoryId: "c1",
        suggestedCategoryName: "Groceries",
      });
      expect(result.rows[61]).toMatchObject({ suggestedCategoryId: "c1" });
      expect(result.warnings).toEqual([]);
    });
  });

  describe("categorization", () => {
    it("warns instead of asking the model to match against an empty category list", async () => {
      categoryRepo.findAllByUserId.mockResolvedValue([]);
      mockAi.complete.mockResolvedValueOnce(
        aiOk(
          '{"hasHeader":true,"dateIndex":0,"descriptionIndex":1,"amountIndex":2,"dateFormat":"YYYY-MM-DD","decimalSeparator":".","negativeIsExpense":true,"cardName":null,"cardBrand":null}',
        ),
      );
      const csv = "date,title,amount\n2026-06-01,MERCADO,-12.34";

      const result = await useCase.execute(userId, { csv });

      expect(result.warnings).toEqual([
        "No categories yet — create some to enable auto-categorization.",
      ]);
      expect(result.rows[0]).toMatchObject({
        title: "MERCADO",
        suggestedCategoryId: null,
        suggestedCategoryName: null,
      });
      // Mapping only: no tokens spent categorizing against nothing.
      expect(mockAi.complete).toHaveBeenCalledTimes(1);
    });
  });
});
