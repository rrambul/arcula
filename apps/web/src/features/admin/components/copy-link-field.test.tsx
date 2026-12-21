import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CopyLinkField } from "./copy-link-field";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
import { toast } from "sonner";

const URL_TEXT = "https://money.home/signup?invite=xyz";
const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");

function setClipboard(value: unknown) {
  Object.defineProperty(navigator, "clipboard", { value, configurable: true });
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  if (original) Object.defineProperty(navigator, "clipboard", original);
  else Reflect.deleteProperty(navigator, "clipboard");
});

describe("CopyLinkField", () => {
  it("shows the link in a read-only field", () => {
    render(<CopyLinkField id="x" url={URL_TEXT} />);
    expect(screen.getByLabelText("Link")).toHaveValue(URL_TEXT);
    expect(screen.getByLabelText("Link")).toHaveAttribute("readonly");
  });

  it("copies the link and says so", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard({ writeText });
    render(<CopyLinkField id="x" url={URL_TEXT} />);
    await user.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Link copied"));
    expect(writeText).toHaveBeenCalledWith(URL_TEXT);
  });

  it("selects the link for the user to copy when the browser refuses", async () => {
    const user = userEvent.setup();
    setClipboard({ writeText: vi.fn().mockRejectedValue(new Error("denied")) });
    render(<CopyLinkField id="x" url={URL_TEXT} />);
    await user.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Couldn't copy. The link is selected: copy it yourself.",
      ),
    );
    expect(screen.getByLabelText("Link")).toHaveFocus();
  });

  it("falls back the same way on plain HTTP, where there is no clipboard", async () => {
    const user = userEvent.setup();
    setClipboard(undefined);
    render(<CopyLinkField id="x" url={URL_TEXT} />);
    await user.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
  });
});
