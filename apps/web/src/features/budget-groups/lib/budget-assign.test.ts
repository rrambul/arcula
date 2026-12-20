import { describe, it, expect } from "vitest";
import { BudgetGroupSource, type BudgetGroup } from "@arcula/shared-types";
import { assignmentOwners, movedOnAssign, splitForAssign } from "./budget-assign";

const groups = [
  {
    id: "ess",
    name: "Essenciais",
    sourceType: BudgetGroupSource.CATEGORIES,
    categoryIds: ["rent"],
  },
  {
    id: "life",
    name: "Estilo de vida",
    sourceType: BudgetGroupSource.CATEGORIES,
    categoryIds: ["food", "fun"],
  },
  {
    id: "inv",
    name: "Investir",
    sourceType: BudgetGroupSource.INVESTMENTS,
    investmentIds: ["cdb"],
  },
] as BudgetGroup[];

const items = [
  { id: "rent", name: "Moradia" },
  { id: "food", name: "Restaurantes" },
  { id: "pets", name: "Pets" },
  { id: "fun", name: "Lazer" },
];

describe("assignmentOwners", () => {
  it("maps each item to the budget of the same source that holds it", () => {
    const owners = assignmentOwners(groups, "CATEGORIES");
    expect(owners.get("food")).toEqual({ id: "life", name: "Estilo de vida" });
    expect(owners.get("rent")).toEqual({ id: "ess", name: "Essenciais" });
    expect(owners.has("cdb")).toBe(false);
  });
});

describe("splitForAssign", () => {
  it("lists free and own items first, then the ones in other budgets with their owner", () => {
    const { mine, elsewhere } = splitForAssign(
      items,
      assignmentOwners(groups, "CATEGORIES"),
      "ess",
    );
    expect(mine.map((i) => i.id)).toEqual(["rent", "pets"]);
    expect(elsewhere.map((i) => [i.id, i.owner.name])).toEqual([
      ["food", "Estilo de vida"],
      ["fun", "Estilo de vida"],
    ]);
  });
});

describe("movedOnAssign", () => {
  it("names the chosen items that leave another budget, by budget", () => {
    const moved = movedOnAssign(
      new Set(["rent", "food", "fun", "pets"]),
      items,
      assignmentOwners(groups, "CATEGORIES"),
      "ess",
    );
    expect(moved).toEqual([
      { budget: { id: "life", name: "Estilo de vida" }, names: ["Restaurantes", "Lazer"] },
    ]);
  });

  it("is empty when nothing comes from another budget", () => {
    expect(
      movedOnAssign(
        new Set(["rent", "pets"]),
        items,
        assignmentOwners(groups, "CATEGORIES"),
        "ess",
      ),
    ).toEqual([]);
  });
});
