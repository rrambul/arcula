import { describe, it, expect } from "vitest";
import en from "../../../messages/en.json";
import { GUIDES } from "./guide-content";
import { TOURS } from "./tour/tour-content";

/** Every string in a nested value, with the path it sits at. */
function strings(value: unknown, path = ""): [string, string][] {
  if (typeof value === "string") return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((v, i) => strings(v, `${path}[${i}]`));
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([k, v]) => strings(v, path ? `${path}.${k}` : k));
  }
  return [];
}

/** The one place the Portuguese word is glossed, where the concept is introduced. */
const GLOSS = "Record an installment purchase (parcelado) once";

/**
 * The English copy says "installment(s)" and "installment purchase". The
 * Portuguese "parcela(s)"/"parcelado" crept into the Installments tour, guide
 * and Learn cards; only one gloss is allowed.
 */
describe("English copy", () => {
  const english = [
    ...strings(en, "en.json"),
    ...Object.entries(GUIDES).flatMap(([key, guide]) => strings(guide.en, `GUIDES.${key}.en`)),
    ...Object.entries(TOURS).flatMap(([key, tour]) => strings(tour.en, `TOURS.${key}.en`)),
  ];

  it("uses no Portuguese word for an installment, but for one gloss", () => {
    const portuguese = english.filter(
      ([, text]) => /parcel/i.test(text) && !text.startsWith(GLOSS),
    );
    expect(portuguese).toEqual([]);
  });

  it("glosses the term once, in the Installments guide", () => {
    expect(english.filter(([, text]) => text.includes("(parcelado)"))).toEqual([
      ["GUIDES.installments.en.purpose", expect.stringContaining(GLOSS)],
    ]);
  });
});
