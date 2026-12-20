import { describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";

import { useFormFields } from "./use-form-fields";

describe("useFormFields", () => {
  it("builds the state once, on the first render", () => {
    const init = vi.fn(() => ({ name: "Rent", amount: "10" }));
    const { result, rerender } = renderHook(() => useFormFields(init));
    rerender();
    expect(init).toHaveBeenCalledTimes(1);
    expect(result.current.form).toEqual({ name: "Rent", amount: "10" });
  });

  it("sets one field and keeps the others", () => {
    const { result } = renderHook(() => useFormFields(() => ({ name: "Rent", amount: "10" })));
    act(() => result.current.setField("amount", "12"));
    expect(result.current.form).toEqual({ name: "Rent", amount: "12" });
  });

  it("keeps the same object when the value does not change", () => {
    const { result } = renderHook(() => useFormFields(() => ({ name: "Rent" })));
    const before = result.current.form;
    act(() => result.current.setField("name", "Rent"));
    expect(result.current.form).toBe(before);
  });

  it("keeps the same setter between renders", () => {
    const { result, rerender } = renderHook(() => useFormFields(() => ({ name: "" })));
    const setter = result.current.setField;
    act(() => result.current.setField("name", "x"));
    rerender();
    expect(result.current.setField).toBe(setter);
  });
});

describe("useFormFields with a seed key", () => {
  type Row = { id: string; name: string };
  const init = (row: Row | undefined) => () => ({ name: row?.name ?? "" });

  function renderSeeded(initial: Row | undefined) {
    return renderHook(({ row }: { row: Row | undefined }) => useFormFields(init(row), row?.id), {
      initialProps: { row: initial },
    });
  }

  it("seeds once the record arrives after the first render", () => {
    const { result, rerender } = renderSeeded(undefined);
    expect(result.current.form.name).toBe("");
    rerender({ row: { id: "r1", name: "Rent" } });
    expect(result.current.form.name).toBe("Rent");
  });

  it("keeps the user's edits when the same record is passed again", () => {
    const row = { id: "r1", name: "Rent" };
    const { result, rerender } = renderSeeded(row);
    act(() => result.current.setField("name", "Rent (June)"));
    rerender({ row: { ...row, name: "Rent (refetched)" } });
    expect(result.current.form.name).toBe("Rent (June)");
  });

  it("never overwrites what the user typed before the record arrived", () => {
    const { result, rerender } = renderSeeded(undefined);
    act(() => result.current.setField("name", "Typed"));
    rerender({ row: { id: "r1", name: "Rent" } });
    expect(result.current.form.name).toBe("Typed");
  });

  it("re-seeds from a different record while the form is untouched", () => {
    const { result, rerender } = renderSeeded({ id: "r1", name: "Rent" });
    rerender({ row: { id: "r2", name: "Gym" } });
    expect(result.current.form.name).toBe("Gym");
  });
});
