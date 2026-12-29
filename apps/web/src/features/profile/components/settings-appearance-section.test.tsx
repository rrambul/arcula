import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen } from "@testing-library/react";
import { useTheme } from "next-themes";
import { renderWithUser } from "@/test-utils";
import { SettingsAppearanceSection } from "./settings-appearance-section";

const setTheme = vi.fn();

function stubTheme(theme: string | undefined) {
  vi.mocked(useTheme).mockReturnValue({ theme, setTheme } as unknown as ReturnType<
    typeof useTheme
  >);
}

beforeEach(() => {
  localStorage.clear();
  setTheme.mockClear();
  stubTheme("dark");
});

describe("SettingsAppearanceSection", () => {
  it("shows the current theme and can go back to following the system", async () => {
    const { user } = renderWithUser(<SettingsAppearanceSection />);
    expect(screen.getByRole("radio", { name: "Dark" })).toBeChecked();

    await user.click(screen.getByRole("radio", { name: "System" }));
    expect(setTheme).toHaveBeenCalledWith("system");
  });

  it("reads an unknown theme as following the system", () => {
    stubTheme(undefined);
    renderWithUser(<SettingsAppearanceSection />);
    expect(screen.getByRole("radio", { name: "System" })).toBeChecked();
  });

  it("starts on Arcula's palette and remembers another one", async () => {
    const { user } = renderWithUser(<SettingsAppearanceSection />);
    const group = screen.getByRole("group", { name: "Color palette" });
    expect(group).toHaveTextContent("Warnings stay red and amber");
    expect(screen.getByRole("radio", { name: "Arcula" })).toBeChecked();

    const distinct = screen.getByRole("radio", { name: "High distinction" });
    expect(distinct).toHaveAccessibleDescription("Easier to tell apart with color blindness.");
    await user.click(distinct);

    expect(distinct).toBeChecked();
    expect(screen.getByRole("radio", { name: "Arcula" })).not.toBeChecked();
    expect(localStorage.getItem("arcula:appearance:palette")).toBe("distinct");
  });

  it("previews each palette in its own colours", () => {
    const { container } = renderWithUser(<SettingsAppearanceSection />);
    // No accessible handle: the previews are decorative, the names and descriptions say it.
    const previews = Array.from(container.querySelectorAll<HTMLElement>("[data-palette]"));
    expect(previews.map((el) => el.dataset.palette)).toEqual(["arcula", "vivid", "distinct"]);
  });
});
