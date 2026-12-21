import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EmojiPicker } from "./emoji-picker";

describe("EmojiPicker", () => {
  it("shows the placeholder and 'No emoji' when empty", () => {
    render(<EmojiPicker value={null} onChange={vi.fn()} />);
    expect(screen.getByText("No emoji")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Choose an emoji" })).toBeInTheDocument();
  });

  it("renders the current emoji on the trigger", () => {
    render(<EmojiPicker value="🏠" onChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Choose an emoji" })).toHaveTextContent("🏠");
  });

  it("opens the grid and selects an emoji, then closes", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<EmojiPicker value={null} onChange={onChange} />);
    await user.click(screen.getByRole("button", { name: "Choose an emoji" }));
    const option = screen.getByRole("button", { name: "🏡" });
    await user.click(option);
    expect(onChange).toHaveBeenCalledWith("🏡");
    expect(screen.queryByRole("button", { name: "🏡" })).not.toBeInTheDocument();
  });

  it("clears the value via Remove", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<EmojiPicker value="🏠" onChange={onChange} />);
    await user.click(screen.getByText("Remove"));
    expect(onChange).toHaveBeenCalledWith(null);
  });
});
