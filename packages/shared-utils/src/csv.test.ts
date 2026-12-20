import { describe, it, expect } from "vitest";
import { toCsv, parseDelimited, detectDelimiter, detectInstallment } from "./csv";

describe("toCsv", () => {
  const columns = [
    { key: "name" as const, header: "Name" },
    { key: "amount" as const, header: "Amount" },
  ];

  it("produces a header row and data rows", () => {
    const csv = toCsv([{ name: "Food", amount: 100 }], columns);
    expect(csv).toBe("Name,Amount\nFood,100");
  });

  it("returns only the header for an empty array", () => {
    expect(toCsv([], columns)).toBe("Name,Amount");
  });

  it("quotes and escapes values with commas, quotes, or newlines", () => {
    const csv = toCsv([{ name: 'A, "B"', amount: "line1\nline2" }], columns);
    expect(csv).toBe('Name,Amount\n"A, ""B""","line1\nline2"');
  });

  it("separates cells with a semicolon when asked, quoting cells that hold one", () => {
    const csv = toCsv([{ name: "Luz; água", amount: "780,45" }], columns, { delimiter: ";" });
    expect(csv).toBe('Name;Amount\n"Luz; água";780,45');
    // The import reads the file back with the same separator.
    expect(detectDelimiter(csv)).toBe(";");
    expect(parseDelimited(csv, ";")).toEqual([
      ["Name", "Amount"],
      ["Luz; água", "780,45"],
    ]);
  });

  it("renders null and undefined as empty strings", () => {
    const csv = toCsv([{ name: null, amount: undefined }] as any, columns);
    expect(csv).toBe("Name,Amount\n,");
  });

  describe("formula injection", () => {
    it.each([
      ["=SUM(A1)", "'=SUM(A1)"],
      ["+1+1", "'+1+1"],
      ["-cmd|' /C calc'!A0", "'-cmd|' /C calc'!A0"],
      ["@SUM(A1)", "'@SUM(A1)"],
      ["\tfoo", "'\tfoo"],
    ])("neutralises a cell starting with a formula trigger: %j", (input, expected) => {
      const csv = toCsv([{ name: input, amount: 1 }], columns);
      expect(csv.split("\n")[1]).toBe(`${expected},1`);
    });

    it("still quotes a neutralised cell that needs quoting", () => {
      const csv = toCsv([{ name: '=HYPERLINK("x")', amount: 1 }], columns);
      expect(csv.split("\n")[1]).toBe(`"'=HYPERLINK(""x"")",1`);
    });

    it("quotes a cell starting with CR and keeps the apostrophe", () => {
      const csv = toCsv([{ name: "\rfoo", amount: 1 }], columns);
      expect(csv.split("\n")[1]).toBe(`"'\rfoo",1`);
    });

    it("leaves negative numeric strings untouched", () => {
      const csv = toCsv([{ name: "-12.50", amount: "-1,5" }], columns);
      // "-1,5" is still quoted for its comma, but gets no apostrophe.
      expect(csv.split("\n")[1]).toBe('-12.50,"-1,5"');
    });

    it("leaves numbers (not strings) untouched", () => {
      const csv = toCsv([{ name: -12.5, amount: -3 }], columns);
      expect(csv.split("\n")[1]).toBe("-12.5,-3");
    });

    it("leaves ordinary text untouched", () => {
      const csv = toCsv([{ name: "Food", amount: "a=b" }], columns);
      expect(csv.split("\n")[1]).toBe("Food,a=b");
    });
  });
});

describe("parseDelimited", () => {
  it("parses simple comma-separated rows", () => {
    expect(parseDelimited("a,b,c\n1,2,3")).toEqual([
      ["a", "b", "c"],
      ["1", "2", "3"],
    ]);
  });

  it("supports a custom delimiter", () => {
    expect(parseDelimited("a;b\n1;2", ";")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("keeps delimiters and newlines inside quoted fields", () => {
    expect(parseDelimited('name,note\n"Doe, Jane","line1\nline2"')).toEqual([
      ["name", "note"],
      ["Doe, Jane", "line1\nline2"],
    ]);
  });

  it("unescapes doubled quotes", () => {
    expect(parseDelimited('x\n"a ""b"" c"')).toEqual([["x"], ['a "b" c']]);
  });

  it("handles CRLF line endings and a leading BOM", () => {
    expect(parseDelimited("﻿a,b\r\n1,2\r\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("drops a trailing empty line", () => {
    expect(parseDelimited("a\n1\n")).toEqual([["a"], ["1"]]);
  });
});

describe("detectDelimiter", () => {
  it("detects semicolons", () => {
    expect(detectDelimiter("a;b;c\n1;2;3")).toBe(";");
  });

  it("defaults to comma when none are present", () => {
    expect(detectDelimiter("abc")).toBe(",");
  });
});

describe("detectInstallment", () => {
  it("detects 'PARCELA 03/10' and cleans the title", () => {
    expect(detectInstallment("NETSHOES PARCELA 03/10")).toEqual({
      number: 3,
      total: 10,
      cleanTitle: "NETSHOES",
    });
  });

  it("detects a bare N/M marker", () => {
    expect(detectInstallment("UBER 2/12")).toMatchObject({ number: 2, total: 12 });
  });

  it("detects the 'N de M' form", () => {
    expect(detectInstallment("Compra 3 de 10")).toMatchObject({ number: 3, total: 10 });
  });

  it("returns null without a marker", () => {
    expect(detectInstallment("SUPERMERCADO PAO DE ACUCAR")).toBeNull();
  });

  it("rejects impossible markers (number > total)", () => {
    expect(detectInstallment("X 11/10")).toBeNull();
  });

  it.each([
    ["NETSHOES PARCELA 03/10", 3, 10],
    ["Parc 3/10", 3, 10],
    ["parc. 3/10", 3, 10],
    ["3 de 10", 3, 10],
    ["LOJA (2/12)", 2, 12],
    ["MAGALU 2 / 12", 2, 12],
  ])("parses %j", (desc, number, total) => {
    expect(detectInstallment(desc)).toMatchObject({ number, total });
  });

  it("returns null for an empty description", () => {
    expect(detectInstallment("")).toBeNull();
  });

  it("does not treat 'N deM' or 'Nde M' as a marker", () => {
    expect(detectInstallment("3 de10")).toBeNull();
    expect(detectInstallment("3de 10")).toBeNull();
  });

  it("only scans the first 200 characters", () => {
    expect(detectInstallment(`${"x".repeat(200)} 3/10`)).toBeNull();
    expect(detectInstallment(`${"x".repeat(190)} 3/10`)).toMatchObject({ number: 3, total: 10 });
  });

  it("keeps the clean title built from the whole description", () => {
    const tail = "y".repeat(300);
    const result = detectInstallment(`LOJA 3/10 ${tail}`);
    expect(result).toMatchObject({ number: 3, total: 10, cleanTitle: `LOJA ${tail}` });
  });

  it.each([
    `1${" ".repeat(100_000)}`,
    `1${" ".repeat(100_000)}de 10`,
    `NETSHOES${" ".repeat(100_000)}1/2`,
    " ".repeat(100_000),
    "1 ".repeat(50_000),
  ])("returns quickly on a pathological 100k-char description", (desc) => {
    const start = Date.now();
    detectInstallment(desc);
    expect(Date.now() - start).toBeLessThan(50);
  });
});
