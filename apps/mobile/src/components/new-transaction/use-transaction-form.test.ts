import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type { Transaction } from "@arcula/shared-types";

import { makeTransaction } from "../../test-utils";
import { useTransactionForm } from "./use-transaction-form";

describe("useTransactionForm", () => {
  it("seeds from a row that is already there", () => {
    const { result } = renderHook(() => useTransactionForm(makeTransaction({ title: "Rent" })));
    expect(result.current.form.title).toBe("Rent");
  });

  it("seeds once the row arrives after the first render", () => {
    const { result, rerender } = renderHook(
      ({ existing }: { existing: Transaction | undefined }) => useTransactionForm(existing),
      { initialProps: { existing: undefined as Transaction | undefined } },
    );
    expect(result.current.form.title).toBe("");

    rerender({ existing: makeTransaction({ id: "t1", title: "Rent", amount: 1200 }) });
    expect(result.current.form.title).toBe("Rent");
    expect(result.current.form.amount).toBe("1200");
  });

  it("keeps the user's edits when the same row is refetched", () => {
    const row = makeTransaction({ id: "t1", title: "Rent" });
    const { result, rerender } = renderHook(
      ({ existing }: { existing: Transaction | undefined }) => useTransactionForm(existing),
      { initialProps: { existing: row } },
    );
    act(() => result.current.setField("title", "Rent (June)"));
    rerender({ existing: { ...row } });
    expect(result.current.form.title).toBe("Rent (June)");
  });
});
