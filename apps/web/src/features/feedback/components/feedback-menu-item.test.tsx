import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { FeedbackMenuItem } from "./feedback-menu-item";

// Stub the dialog so this unit test doesn't pull in React Query / the form.
vi.mock("./feedback-dialog", () => ({
  FeedbackDialog: ({ open }: { open: boolean }) =>
    open ? <div role="dialog">feedback dialog</div> : null,
}));

beforeEach(() => vi.clearAllMocks());

describe("FeedbackMenuItem", () => {
  it("renders the trigger button", () => {
    render(<FeedbackMenuItem />);
    expect(screen.getByRole("button", { name: "Send feedback" })).toBeInTheDocument();
  });

  it("opens the dialog when the trigger is clicked", () => {
    render(<FeedbackMenuItem />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Send feedback" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
