import { describe, it, expect } from "vitest";
import { matchesConfirmWord } from "./confirm-word";

describe("matchesConfirmWord", () => {
  it("accepts the word in any case, with spaces around it", () => {
    expect(matchesConfirmWord("EXCLUIR", "EXCLUIR", "pt-BR")).toBe(true);
    expect(matchesConfirmWord(" excluir ", "EXCLUIR", "pt-BR")).toBe(true);
    expect(matchesConfirmWord("delete", "DELETE", "en")).toBe(true);
  });

  it("refuses anything else", () => {
    expect(matchesConfirmWord("", "EXCLUIR", "pt-BR")).toBe(false);
    expect(matchesConfirmWord("EXCLUI", "EXCLUIR", "pt-BR")).toBe(false);
    expect(matchesConfirmWord("DELETE", "EXCLUIR", "pt-BR")).toBe(false);
  });
});
