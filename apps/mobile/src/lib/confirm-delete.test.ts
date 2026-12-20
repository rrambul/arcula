import { afterEach, describe, expect, it, vi } from "vitest";
import { Alert } from "react-native";

import { confirmDelete, confirmDeleteTransaction } from "./confirm-delete";

const t = (key: string) => key;

function lastAlert() {
  const call = vi.mocked(Alert.alert).mock.calls.at(-1);
  if (!call) throw new Error("Alert.alert was not called");
  const [title, message, buttons] = call;
  return { title, message, buttons: buttons ?? [] };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("confirmDelete", () => {
  it("shows the title and message with a Cancel and a destructive Delete button", () => {
    vi.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const onConfirm = vi.fn();
    confirmDelete({ title: "Delete goal", message: "This can't be undone.", onConfirm });

    const { title, message, buttons } = lastAlert();
    expect(title).toBe("Delete goal");
    expect(message).toBe("This can't be undone.");
    expect(buttons.map((b) => [b.text, b.style])).toEqual([
      ["Cancel", "cancel"],
      ["Delete", "destructive"],
    ]);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("runs onConfirm only when the destructive button is pressed", () => {
    vi.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const onConfirm = vi.fn();
    confirmDelete({ title: "Delete item", message: "Gone.", onConfirm });

    const { buttons } = lastAlert();
    buttons.find((b) => b.style === "cancel")?.onPress?.();
    expect(onConfirm).not.toHaveBeenCalled();
    buttons.find((b) => b.style === "destructive")?.onPress?.();
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("takes custom button labels", () => {
    vi.spyOn(Alert, "alert").mockImplementation(() => undefined);
    confirmDelete({
      title: "x",
      message: "y",
      onConfirm: vi.fn(),
      cancelLabel: "Cancelar",
      confirmLabel: "Excluir",
    });
    expect(lastAlert().buttons.map((b) => b.text)).toEqual(["Cancelar", "Excluir"]);
  });
});

describe("confirmDeleteTransaction", () => {
  it("offers this one or the whole series for a recurring transaction", () => {
    vi.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const onDeleteOne = vi.fn();
    const onDeleteSeries = vi.fn();
    confirmDeleteTransaction({ t, installment: false, onDeleteOne, onDeleteSeries });

    const { title, message, buttons } = lastAlert();
    expect(title).toBe("transactionForm.deleteRecurringTitle");
    expect(message).toBe("transactionForm.deleteRecurringMessage");
    expect(buttons.map((b) => b.text)).toEqual([
      "common.cancel",
      "transactionForm.deleteThisOne",
      "transactionForm.deleteAllRecurring",
    ]);
    buttons[1]?.onPress?.();
    expect(onDeleteOne).toHaveBeenCalledTimes(1);
    buttons[2]?.onPress?.();
    expect(onDeleteSeries).toHaveBeenCalledTimes(1);
  });

  it("warns that the whole purchase goes for an installment parcela", () => {
    vi.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const onDeleteOne = vi.fn();
    confirmDeleteTransaction({ t, installment: true, onDeleteOne });

    const { title, message, buttons } = lastAlert();
    expect(title).toBe("transactionForm.deleteInstallmentTitle");
    expect(message).toBe("transactionForm.deleteInstallmentMessage");
    expect(buttons.map((b) => b.text)).toEqual(["common.cancel", "common.delete"]);
    buttons[1]?.onPress?.();
    expect(onDeleteOne).toHaveBeenCalledTimes(1);
  });

  it("asks plainly for a one-time transaction", () => {
    vi.spyOn(Alert, "alert").mockImplementation(() => undefined);
    confirmDeleteTransaction({ t, installment: false, onDeleteOne: vi.fn() });
    const { title, message } = lastAlert();
    expect(title).toBe("transactionForm.deleteTitle");
    expect(message).toBe("transactionForm.deleteMessage");
  });
});
