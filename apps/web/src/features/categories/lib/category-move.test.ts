import { describe, it, expect } from "vitest";
import { CategoryType } from "@arcula/shared-types";
import { makeCategory } from "@/test-utils";
import { moveTargetsFor } from "./category-move";

describe("moveTargetsFor", () => {
  it("offers the other categories of the same type, by name", () => {
    const rent = makeCategory({ id: "rent", name: "Moradia", type: CategoryType.EXPENSE });
    const food = makeCategory({ id: "food", name: "Mercado", type: CategoryType.EXPENSE });
    const fun = makeCategory({ id: "fun", name: "Lazer", type: CategoryType.EXPENSE });
    const salary = makeCategory({ id: "sal", name: "Salário", type: CategoryType.RECEIVABLE });

    expect(moveTargetsFor(rent, [rent, food, fun, salary]).map((c) => c.id)).toEqual([
      "fun",
      "food",
    ]);
  });
});
