import { localizedRenames, type NamedCategory } from "./category-names";

const cat = (
  id: string,
  name: string,
  type = "EXPENSE",
  starterKey: string | null = null,
): NamedCategory => ({ id, name, type, starterKey });

describe("localizedRenames", () => {
  it("puts the system categories in the language, whatever language made them", () => {
    const categories = [
      cat("inv", "Investimentos"),
      cat("goals", "Cofrinhos"),
      cat("wd", "Resgates", "RECEIVABLE"),
    ];
    expect(localizedRenames(categories, "en")).toEqual([
      { id: "inv", name: "Investments" },
      { id: "goals", name: "Goals" },
      { id: "wd", name: "Withdrawals" },
    ]);
    expect(localizedRenames([cat("goals", "Goals")], "pt-BR")).toEqual([
      { id: "goals", name: "Cofrinhos" },
    ]);
  });

  it("puts the starters the user never renamed in the language", () => {
    const categories = [
      cat("food", "Food", "EXPENSE", "food"),
      cat("other-in", "Other", "RECEIVABLE", "other-income"),
      cat("other-out", "Other", "EXPENSE", "other-expense"),
    ];
    expect(localizedRenames(categories, "pt-BR")).toEqual([
      { id: "food", name: "Alimentação" },
      { id: "other-in", name: "Outros" },
      { id: "other-out", name: "Outros" },
    ]);
  });

  it("leaves the user's own categories, and names already right, alone", () => {
    expect(
      localizedRenames(
        [cat("pets", "Pets"), cat("food", "Alimentação", "EXPENSE", "food"), cat("x", "Food")],
        "pt-BR",
      ),
    ).toEqual([]);
  });

  it("ignores a starter key it doesn't know", () => {
    expect(localizedRenames([cat("a", "Food", "EXPENSE", "gone")], "pt-BR")).toEqual([]);
  });

  it("never gives a category the name another of the same type holds", () => {
    // The starter "Food" next to the user's own "Alimentação": renaming would
    // make two look the same, so the starter keeps its name.
    const clash = [cat("starter", "Food", "EXPENSE", "food"), cat("own", "alimentação")];
    expect(localizedRenames(clash, "pt-BR")).toEqual([]);
    // The same starter seeded in both languages: each already holds the
    // other's target name, so both stay as they are.
    const twins = [
      cat("pt", "Moradia", "EXPENSE", "housing"),
      cat("en", "Housing", "EXPENSE", "housing"),
    ];
    expect(localizedRenames(twins, "pt-BR")).toEqual([]);
    expect(localizedRenames(twins, "en")).toEqual([]);
  });

  it("lets a name of the other type stand, and fixes a name's case", () => {
    expect(
      localizedRenames(
        [cat("in", "Outros", "RECEIVABLE"), cat("out", "Other", "EXPENSE", "other-expense")],
        "pt-BR",
      ),
    ).toEqual([{ id: "out", name: "Outros" }]);
    expect(localizedRenames([cat("g", "cofrinhos")], "pt-BR")).toEqual([
      { id: "g", name: "Cofrinhos" },
    ]);
  });
});
