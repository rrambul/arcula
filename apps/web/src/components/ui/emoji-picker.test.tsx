import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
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

  it("opens the grid and selects an emoji, then closes", () => {
    const onChange = vi.fn();
    render(<EmojiPicker value={null} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Choose an emoji" }));
    const option = screen.getByRole("button", { name: "🏡" });
    fireEvent.click(option);
    expect(onChange).toHaveBeenCalledWith("🏡");
    expect(screen.queryByRole("button", { name: "🏡" })).not.toBeInTheDocument();
  });

  it("clears the value via Remove", () => {
    const onChange = vi.fn();
    render(<EmojiPicker value="🏠" onChange={onChange} />);
    fireEvent.click(screen.getByText("Remove"));
    expect(onChange).toHaveBeenCalledWith(null);
  });
});
