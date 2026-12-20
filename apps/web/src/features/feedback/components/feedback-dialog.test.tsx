import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { FeedbackDialog } from "./feedback-dialog";

const mutate = vi.fn();
vi.mock("../api/use-feedback", () => ({
  useSubmitFeedback: () => ({ mutate, isPending: false }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { toast } from "sonner";

beforeEach(() => vi.clearAllMocks());

describe("FeedbackDialog", () => {
  it("renders the type picker and message field when open", () => {
    render(<FeedbackDialog open onOpenChange={vi.fn()} />);

    expect(screen.getByText("Send feedback")).toBeInTheDocument();
    expect(screen.getByLabelText("Message")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Feedback" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Support" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Bug" })).toBeInTheDocument();
  });

  it("switches the active type when another type is picked", () => {
    render(<FeedbackDialog open onOpenChange={vi.fn()} />);

    const feedback = screen.getByRole("radio", { name: "Feedback" });
    const bug = screen.getByRole("radio", { name: "Bug" });
    expect(feedback).toHaveAttribute("aria-checked", "true");
    expect(bug).toHaveAttribute("aria-checked", "false");

    fireEvent.click(bug);

    expect(bug).toHaveAttribute("aria-checked", "true");
    expect(feedback).toHaveAttribute("aria-checked", "false");
  });

  it("describes the dialog with its intro text", () => {
    render(<FeedbackDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
      "Share an idea, ask for help, or report a bug — we read everything.",
    );
  });

  it("moves the type with the arrow keys, keeping one tab stop", () => {
    render(<FeedbackDialog open onOpenChange={vi.fn()} />);
    const feedback = screen.getByRole("radio", { name: "Feedback" });
    const support = screen.getByRole("radio", { name: "Support" });
    const bug = screen.getByRole("radio", { name: "Bug" });
    expect(feedback).toHaveAttribute("tabindex", "0");
    expect(bug).toHaveAttribute("tabindex", "-1");

    fireEvent.keyDown(feedback, { key: "ArrowRight" });
    expect(support).toHaveAttribute("aria-checked", "true");
    expect(support).toHaveFocus();

    fireEvent.keyDown(support, { key: "ArrowLeft" });
    fireEvent.keyDown(feedback, { key: "ArrowLeft" });
    expect(bug).toHaveAttribute("aria-checked", "true");
  });

  it("does not submit an empty message", async () => {
    render(<FeedbackDialog open onOpenChange={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => expect(screen.getByText("Please write a message.")).toBeInTheDocument());
    expect(mutate).not.toHaveBeenCalled();
  });

  it("submits the message with auto-captured context, then closes on success", async () => {
    mutate.mockImplementation((_data, opts) => opts?.onSuccess?.());
    const onOpenChange = vi.fn();
    render(<FeedbackDialog open onOpenChange={onOpenChange} />);

    fireEvent.change(screen.getByLabelText("Message"), {
      target: { value: "Love the app" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => expect(mutate).toHaveBeenCalled());
    const payload = mutate.mock.calls[0]![0];
    expect(payload).toMatchObject({ message: "Love the app" });
    expect(payload).toHaveProperty("appVersion");
    expect(payload).toHaveProperty("pageUrl");
    expect(toast.success).toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("shows an error toast when the submission fails", async () => {
    mutate.mockImplementation((_data, opts) => opts?.onError?.());
    render(<FeedbackDialog open onOpenChange={vi.fn()} />);

    fireEvent.change(screen.getByLabelText("Message"), {
      target: { value: "Something broke" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
  });
});
