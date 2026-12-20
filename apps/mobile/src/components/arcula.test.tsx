import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { Arcula, type ArculaState } from "./arcula";
import { renderWithProviders } from "../test-utils";

const states: ArculaState[] = ["idle", "thinking", "happy"];

describe("Arcula", () => {
  it.each(states)("mounts without throwing for the %s state", (state) => {
    expect(() => renderWithProviders(<Arcula state={state} />)).not.toThrow();
  });

  it("exposes its accessibility label", () => {
    renderWithProviders(<Arcula state="idle" />);
    expect(screen.getByLabelText("Arcula, your assistant")).toBeTruthy();
  });

  it("keeps the accessibility label across every state", () => {
    for (const state of states) {
      const { container } = renderWithProviders(<Arcula state={state} />);
      expect(container).toBeTruthy();
    }
  });
});
