import { describe, it, expect } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useDialogState } from "./use-dialog-state";

type Item = { id: string };
type Dialogs = { create: undefined; edit: Item; delete: Item };

describe("useDialogState", () => {
  it("starts with nothing open", () => {
    const { result } = renderHook(() => useDialogState<Dialogs>());
    expect(result.current.current).toBeNull();
    expect(result.current.isOpen("create")).toBe(false);
    expect(result.current.targetOf("edit")).toBeNull();
  });

  it("opens a dialog without a target", () => {
    const { result } = renderHook(() => useDialogState<Dialogs>());
    act(() => result.current.open("create"));
    expect(result.current.isOpen("create")).toBe(true);
    expect(result.current.targetOf("create")).toBeNull();
  });

  it("opens a dialog on its target", () => {
    const item = { id: "a" };
    const { result } = renderHook(() => useDialogState<Dialogs>());
    act(() => result.current.open("edit", item));
    expect(result.current.targetOf("edit")).toBe(item);
    expect(result.current.targetOf("delete")).toBeNull();
    expect(result.current.current).toEqual({ kind: "edit", target: item });
  });

  it("holds one dialog at a time: opening another replaces it", () => {
    const item = { id: "a" };
    const { result } = renderHook(() => useDialogState<Dialogs>());
    act(() => result.current.open("edit", item));
    act(() => result.current.open("delete", item));
    expect(result.current.isOpen("edit")).toBe(false);
    expect(result.current.targetOf("delete")).toBe(item);
  });

  it("closes a dialog through its own handlers, and ignores onOpenChange(true)", () => {
    const { result } = renderHook(() => useDialogState<Dialogs>());
    act(() => result.current.open("create"));
    act(() => result.current.onOpenChange("create")(true));
    expect(result.current.isOpen("create")).toBe(true);

    act(() => result.current.onOpenChange("create")(false));
    expect(result.current.current).toBeNull();

    act(() => result.current.open("edit", { id: "a" }));
    act(() => result.current.onClose("edit")());
    expect(result.current.current).toBeNull();
  });

  it("does not let a dialog that closes late close the one opened since", () => {
    const { result } = renderHook(() => useDialogState<Dialogs>());
    act(() => result.current.open("delete", { id: "a" }));
    const closeDelete = result.current.onClose("delete");

    // The user dismissed the delete and opened an edit before the delete's request finished.
    act(() => result.current.open("edit", { id: "b" }));
    act(() => closeDelete());

    expect(result.current.targetOf("edit")).toEqual({ id: "b" });
  });

  it("closes either of a shared dialog's kinds (one form for create and edit)", () => {
    const { result } = renderHook(() => useDialogState<Dialogs>());
    act(() => result.current.open("edit", { id: "a" }));
    act(() => result.current.onOpenChange("create", "edit")(false));
    expect(result.current.current).toBeNull();
  });

  it("keeps open, close and each kind's handlers stable across renders", () => {
    const { result, rerender } = renderHook(() => useDialogState<Dialogs>());
    const { open, close } = result.current;
    const onCloseDelete = result.current.onClose("delete");
    const onOpenChangeEdit = result.current.onOpenChange("edit");
    act(() => result.current.open("create"));
    rerender();
    expect(result.current.open).toBe(open);
    expect(result.current.close).toBe(close);
    expect(result.current.onClose("delete")).toBe(onCloseDelete);
    expect(result.current.onOpenChange("edit")).toBe(onOpenChangeEdit);
  });
});
