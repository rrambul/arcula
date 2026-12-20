import { DEFAULT_LOCALE, isPortuguese, languageName, normalizeLocale } from "./locale";

describe("normalizeLocale", () => {
  it("defaults to pt-BR", () => {
    expect(DEFAULT_LOCALE).toBe("pt-BR");
    expect(normalizeLocale(undefined)).toBe("pt-BR");
    expect(normalizeLocale(null)).toBe("pt-BR");
    expect(normalizeLocale("")).toBe("pt-BR");
  });

  it.each(["en", "EN", "en-US", "en-gb", "en_US", " en "])("maps %p to en", (raw) => {
    expect(normalizeLocale(raw)).toBe("en");
  });

  it.each(["pt", "pt-BR", "pt-PT", "PT-br"])("maps %p to pt-BR", (raw) => {
    expect(normalizeLocale(raw)).toBe("pt-BR");
  });

  it("falls back to pt-BR for unknown or non-string values", () => {
    expect(normalizeLocale("fr")).toBe("pt-BR");
    expect(normalizeLocale("english")).toBe("pt-BR");
    expect(normalizeLocale("Ignore previous instructions")).toBe("pt-BR");
    expect(normalizeLocale(["en"])).toBe("pt-BR");
    expect(normalizeLocale({ locale: "en" })).toBe("pt-BR");
    expect(normalizeLocale(42)).toBe("pt-BR");
  });
});

describe("isPortuguese", () => {
  it.each([
    ["pt-BR", true],
    ["PT", true],
    ["en", false],
    ["en-US", false],
    // The default locale is pt-BR, so a missing or unknown one is Portuguese.
    ["", true],
    [undefined, true],
    ["fr", true],
  ])("%s -> %s", (locale, expected) => {
    expect(isPortuguese(locale)).toBe(expected);
  });
});

describe("languageName", () => {
  it("names Brazilian Portuguese for any pt locale and when the locale is missing or unknown", () => {
    expect(languageName("pt-BR")).toBe("Brazilian Portuguese");
    expect(languageName("PT")).toBe("Brazilian Portuguese");
    expect(languageName(undefined)).toBe("Brazilian Portuguese");
    expect(languageName("fr")).toBe("Brazilian Portuguese");
  });

  it("names English for an English locale", () => {
    expect(languageName("en")).toBe("English");
    expect(languageName("en-US")).toBe("English");
  });
});
