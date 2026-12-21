import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useQueryStub, useQueryLoadingStub } from "@/test-utils";
import type { AiStatus } from "../api/use-ai-status";

vi.mock("../api/use-ai-status", () => ({ useAiStatus: vi.fn() }));
vi.mock("@/lib/use-current-user-id", () => ({ useCurrentUserId: vi.fn(() => "u1") }));

import { useAiStatus } from "../api/use-ai-status";
import { AiDataNotice } from "./ai-data-notice";
import { SettingsAiSection } from "./settings-ai-section";

const mockStatus = vi.mocked(useAiStatus);

const status = (overrides: Partial<AiStatus> = {}): AiStatus => ({
  enabled: true,
  provider: "openai-compatible",
  endpoint: "ollama:11434",
  local: true,
  models: { fast: "llama3.1", smart: "qwen2.5:14b", vision: null },
  vision: false,
  ...overrides,
});

beforeEach(() => {
  localStorage.clear();
});

describe("AiDataNotice", () => {
  it("says where the data goes, once, for a local server", async () => {
    const user = userEvent.setup();
    mockStatus.mockReturnValue(useQueryStub(status()) as never);
    const { unmount } = render(<AiDataNotice />);
    expect(screen.getByText("Before you use the AI features")).toBeInTheDocument();
    expect(screen.getByText(/runs on ollama:11434, on your own network/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Got it" }));
    expect(screen.queryByText("Before you use the AI features")).not.toBeInTheDocument();
    unmount();

    render(<AiDataNotice />);
    expect(screen.queryByText("Before you use the AI features")).not.toBeInTheDocument();
  });

  it("warns that data leaves the server for a remote provider", () => {
    mockStatus.mockReturnValue(
      useQueryStub(
        status({ provider: "anthropic", endpoint: "api.anthropic.com", local: false }),
      ) as never,
    );
    render(<AiDataNotice />);
    expect(
      screen.getByText(/runs at api\.anthropic\.com, outside this server/),
    ).toBeInTheDocument();
  });

  it("shows nothing while AI is off", () => {
    mockStatus.mockReturnValue(useQueryStub(status({ enabled: false })) as never);
    const { container } = render(<AiDataNotice />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("SettingsAiSection", () => {
  it("lists the provider, server, where the data goes and the models", () => {
    mockStatus.mockReturnValue(useQueryStub(status()) as never);
    render(<SettingsAiSection />);
    expect(screen.getByText("OpenAI-compatible server")).toBeInTheDocument();
    expect(screen.getByText("ollama:11434")).toBeInTheDocument();
    expect(screen.getByText("Stays on your network")).toBeInTheDocument();
    expect(screen.getByText("qwen2.5:14b")).toBeInTheDocument();
    expect(screen.getByText("Off (no model that reads images)")).toBeInTheDocument();
  });

  it("names Anthropic and says the data leaves the server", () => {
    mockStatus.mockReturnValue(
      useQueryStub(
        status({
          provider: "anthropic",
          endpoint: "api.anthropic.com",
          local: false,
          models: { fast: "a", smart: "b", vision: "c" },
          vision: true,
        }),
      ) as never,
    );
    render(<SettingsAiSection />);
    expect(screen.getByText("Anthropic")).toBeInTheDocument();
    expect(screen.getByText("Leaves this server")).toBeInTheDocument();
  });

  it("says when AI is off, and while it is checking", () => {
    mockStatus.mockReturnValue(useQueryStub(status({ enabled: false })) as never);
    const { unmount } = render(<SettingsAiSection />);
    expect(screen.getByText(/AI features are off/)).toBeInTheDocument();
    unmount();
    mockStatus.mockReturnValue(useQueryLoadingStub() as never);
    render(<SettingsAiSection />);
    expect(screen.getByText("Checking…")).toBeInTheDocument();
  });
});
