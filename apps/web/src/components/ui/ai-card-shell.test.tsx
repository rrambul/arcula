import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IconSparkles } from "@tabler/icons-react";
import { AiCardShell } from "./ai-card-shell";

const base = {
  icon: IconSparkles,
  title: "Insights",
  description: "What the month says",
  regenerateLabel: "Regenerate",
  skeleton: <div data-testid="skeleton-line" />,
  errorText: "Something went wrong",
  retryLabel: "Try again",
  prompt: "Generate insights for this month",
  ctaLabel: "Generate",
};

describe("AiCardShell", () => {
  it("shows the prompt and the call to action before anything was generated", async () => {
    const user = userEvent.setup();
    const onGenerate = vi.fn();
    render(
      <AiCardShell
        {...base}
        isFetching={false}
        isError={false}
        hasResult={false}
        onGenerate={onGenerate}
      >
        <p>result</p>
      </AiCardShell>,
    );
    expect(screen.getByText("Insights")).toBeInTheDocument();
    expect(screen.getByText("What the month says")).toBeInTheDocument();
    expect(screen.getByText("Generate insights for this month")).toBeInTheDocument();
    expect(screen.queryByText("result")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Regenerate" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Generate" }));
    expect(onGenerate).toHaveBeenCalledTimes(1);
  });

  it("shows the skeleton while generating", () => {
    render(
      <AiCardShell {...base} isFetching isError={false} hasResult={false} onGenerate={vi.fn()}>
        <p>result</p>
      </AiCardShell>,
    );
    expect(screen.getByRole("status").parentElement).toHaveAttribute("aria-busy", "true");
    expect(screen.getByTestId("skeleton-line")).toBeInTheDocument();
    expect(screen.queryByText("Generate insights for this month")).not.toBeInTheDocument();
    expect(screen.queryByText("result")).not.toBeInTheDocument();
  });

  it("shows the error with a retry button", async () => {
    const user = userEvent.setup();
    const onGenerate = vi.fn();
    render(
      <AiCardShell {...base} isFetching={false} isError hasResult={false} onGenerate={onGenerate}>
        <p>result</p>
      </AiCardShell>,
    );
    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(onGenerate).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("result")).not.toBeInTheDocument();
  });

  it("renders the result and a regenerate button once there is one", async () => {
    const user = userEvent.setup();
    const onGenerate = vi.fn();
    render(
      <AiCardShell {...base} isFetching={false} isError={false} hasResult onGenerate={onGenerate}>
        <p>result</p>
      </AiCardShell>,
    );
    expect(screen.getByText("result")).toBeInTheDocument();
    const regenerate = screen.getByRole("button", { name: "Regenerate" });
    expect(regenerate).not.toBeDisabled();
    await user.click(regenerate);
    expect(onGenerate).toHaveBeenCalledTimes(1);
  });

  it("disables the regenerate button while regenerating and spins its icon", () => {
    render(
      <AiCardShell {...base} isFetching isError={false} hasResult onGenerate={vi.fn()}>
        <p>result</p>
      </AiCardShell>,
    );
    const regenerate = screen.getByRole("button", { name: "Regenerate" });
    expect(regenerate).toBeDisabled();
    // No accessible handle: the spinning icon is a decorative SVG inside the button.
    expect(regenerate.querySelector("svg")).toHaveClass("motion-safe:animate-spin");
    expect(screen.queryByText("result")).not.toBeInTheDocument();
  });

  it("says generating takes a few seconds, in a live region", () => {
    render(
      <AiCardShell {...base} isFetching isError={false} hasResult={false} onGenerate={vi.fn()}>
        <p>result</p>
      </AiCardShell>,
    );
    expect(screen.getByRole("status")).toHaveTextContent(/takes a few seconds/i);
  });

  it("says AI is unavailable without a retry that cannot work", () => {
    render(
      <AiCardShell
        {...base}
        isFetching={false}
        isError
        isUnavailable
        hasResult={false}
        onGenerate={vi.fn()}
      >
        <p>result</p>
      </AiCardShell>,
    );
    expect(screen.getByText(/ai is unavailable right now/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
  });

  it("shows when the result was generated", () => {
    render(
      <AiCardShell
        {...base}
        generatedAt="2026-12-14T13:05:00.000Z"
        isFetching={false}
        isError={false}
        hasResult
        onGenerate={vi.fn()}
      >
        <p>result</p>
      </AiCardShell>,
    );
    expect(screen.getByText(/^Generated /)).toBeInTheDocument();
  });

  it("keeps the header plain and the empty state's call to action secondary", () => {
    render(
      <AiCardShell
        {...base}
        emptyClassName="py-2"
        isFetching={false}
        isError={false}
        hasResult={false}
        onGenerate={vi.fn()}
      >
        <p>result</p>
      </AiCardShell>,
    );
    expect(screen.getByText("Generate insights for this month").parentElement).toHaveClass("py-2");
    // No accessible handle: the check is that the title holds no inner element at all.
    expect(screen.getByText("Insights").querySelector("span")).toBeNull();
    expect(screen.getByRole("button", { name: "Generate" })).toHaveClass("border");
  });
});
