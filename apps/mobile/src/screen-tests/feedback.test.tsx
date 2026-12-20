import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "../test-utils";

vi.mock("expo-device", () => ({
  manufacturer: "Apple",
  modelName: "iPhone",
  osName: "iOS",
  osVersion: "18",
}));

vi.mock("@/api/use-finances", () => ({
  useSubmitFeedback: vi.fn(),
}));
import { useSubmitFeedback } from "@/api/use-finances";
import FeedbackScreen from "../app/feedback";

const submit = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useSubmitFeedback).mockReturnValue(submit as never);
});

describe("FeedbackScreen", () => {
  it("renders the feedback form", () => {
    renderWithProviders(<FeedbackScreen />);
    expect(screen.getByText("Send feedback")).toBeTruthy();
    expect(screen.getByText("Feedback")).toBeTruthy();
    expect(screen.getByText("Support")).toBeTruthy();
    expect(screen.getByText("Bug")).toBeTruthy();
    expect(screen.getByText("Submit")).toBeTruthy();
  });

  it("shows the description paragraph and the device-context note", () => {
    renderWithProviders(<FeedbackScreen />);
    expect(screen.getByText(/Every message\s+reaches the team building Arcula\./)).toBeTruthy();
    expect(
      screen.getByText("Your app version and device are included to help us debug."),
    ).toBeTruthy();
  });

  it("submits the typed message", () => {
    renderWithProviders(<FeedbackScreen />);
    fireEvent.change(screen.getByPlaceholderText("Tell us what's on your mind…"), {
      target: { value: "Love the app" },
    });
    fireEvent.click(screen.getByText("Submit"));
    expect(submit.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Love the app" }),
    );
  });

  it("includes app version and device info in the appVersion field", () => {
    renderWithProviders(<FeedbackScreen />);
    fireEvent.change(screen.getByPlaceholderText("Tell us what's on your mind…"), {
      target: { value: "Has a bug" },
    });
    fireEvent.click(screen.getByText("Submit"));
    expect(submit.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ appVersion: "1.0.0 · Apple iPhone · iOS 18" }),
    );
  });

  it("shows a thank-you confirmation after a successful submit", async () => {
    renderWithProviders(<FeedbackScreen />);
    fireEvent.change(screen.getByPlaceholderText("Tell us what's on your mind…"), {
      target: { value: "Great work" },
    });
    fireEvent.click(screen.getByText("Submit"));
    await waitFor(() => expect(screen.getByText("Thanks for the feedback!")).toBeTruthy());
    expect(screen.getByText("Done")).toBeTruthy();
  });

  it("shows an error message when submitting fails", async () => {
    vi.mocked(useSubmitFeedback).mockReturnValue({
      mutate: vi.fn(),
      mutateAsync: vi.fn(async () => {
        throw new Error("send failed");
      }),
      isPending: false,
    } as never);
    renderWithProviders(<FeedbackScreen />);
    fireEvent.change(screen.getByPlaceholderText("Tell us what's on your mind…"), {
      target: { value: "Broken" },
    });
    fireEvent.click(screen.getByText("Submit"));
    await waitFor(() => expect(screen.getByText("send failed")).toBeTruthy());
  });
});
