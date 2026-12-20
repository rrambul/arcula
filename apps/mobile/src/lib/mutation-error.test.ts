import { Alert } from "react-native";
import { afterEach, describe, expect, it, vi } from "vitest";

import { messages } from "@/lib/i18n";
import { alertMutationError } from "./mutation-error";

const t = ((key: keyof typeof messages.en) => messages.en[key]) as Parameters<
  typeof alertMutationError
>[0];

describe("alertMutationError", () => {
  afterEach(() => vi.restoreAllMocks());

  it("shows the error's own message", () => {
    const alert = vi.spyOn(Alert, "alert").mockImplementation(() => {});
    alertMutationError(t, new Error("Budget not found"));
    expect(alert).toHaveBeenCalledWith("Something went wrong", "Budget not found");
  });

  it("falls back to a generic line when the error has no message", () => {
    const alert = vi.spyOn(Alert, "alert").mockImplementation(() => {});
    alertMutationError(t, "offline");
    expect(alert).toHaveBeenCalledWith(
      "Something went wrong",
      "Check your connection and try again.",
    );
  });
});
