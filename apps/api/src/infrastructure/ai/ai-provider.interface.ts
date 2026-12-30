/**
 * Provider-neutral AI abstraction. Feature code depends on this interface and
 * an `AI_PROVIDER` token only — never on a vendor SDK or a hardcoded model ID.
 * Swapping vendors = new adapter bound to the token. Swapping a model = change
 * an env var (see AI_MODELS / AiModelRole).
 */

export type AiModelRole = "fast" | "smart" | "vision";

export interface AiMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AiCompleteOptions {
  /** Which model tier to use; resolved to a concrete model ID via config. */
  role: AiModelRole;
  /** Stable system prompt. Kept first so it can be prompt-cached. */
  system?: string;
  messages: AiMessage[];
  maxTokens?: number;
  /** Add an ephemeral cache breakpoint to the system prompt. Default true. */
  cacheSystem?: boolean;
  /**
   * The JSON shape the answer must have. A provider that can enforce it (an
   * OpenAI-compatible server such as Ollama) holds the model to it; the others
   * ignore it, so the prompt must still describe the shape.
   */
  jsonSchema?: AiJsonSchema;
}

/**
 * A named JSON Schema for an answer. Small local models often ignore "answer
 * only in JSON" in a prompt; a schema the server enforces cannot be ignored.
 */
export interface AiJsonSchema {
  name: string;
  schema: Record<string, unknown>;
}

export interface AiUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheCreationTokens: number;
}

/**
 * Why the model stopped. Anything other than "complete" means the reply is a
 * fragment: "truncated" is the output-token cap hit mid-message (any tool call
 * in it may be half-written, so none of them can be trusted), "max_iterations"
 * is the tool loop's safety cap reached while the model still wanted to call
 * tools. Callers must not present a fragment as a finished answer.
 */
export type AiStopReason = "complete" | "truncated" | "max_iterations";

export interface AiCompletionResult {
  text: string;
  usage: AiUsage;
  /** Absent is treated as "complete" by callers that don't care. */
  stopReason?: AiStopReason;
}

/** Provider-neutral tool definition. `inputSchema` is a JSON Schema object. */
export interface AiToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

/** Executes a tool call, returning a string (typically JSON) result. */
export type AiToolExecutor = (name: string, input: Record<string, unknown>) => Promise<string>;

export interface AiCompleteWithToolsOptions {
  role: AiModelRole;
  system?: string;
  messages: AiMessage[];
  tools: AiToolDefinition[];
  executeTool: AiToolExecutor;
  maxTokens?: number;
  /** Safety cap on the tool-use loop. Default 6. */
  maxIterations?: number;
  cacheSystem?: boolean;
}

/** Base64-encoded image input (no data-URL prefix) for vision requests. */
export interface AiImageInput {
  data: string;
  mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif";
}

export interface AiCompleteWithImageOptions {
  /** Use the vision tier. */
  role: AiModelRole;
  system?: string;
  prompt: string;
  image: AiImageInput;
  maxTokens?: number;
  cacheSystem?: boolean;
}

/** What the admin configured, for the status page and the data notice. */
export interface AiProviderInfo {
  enabled: boolean;
  provider: "anthropic" | "openai-compatible" | null;
  /** The host the data goes to, such as "api.anthropic.com" or "ollama:11434". */
  endpoint: string | null;
  /** True when that host is this machine or the local network: no data leaves it. */
  local: boolean;
  /** The model per role; vision is null when no vision model is set. */
  models: Record<AiModelRole, string | null>;
  /** Receipt scanning needs a model that reads images. */
  vision: boolean;
}

export interface IAiProvider {
  /** True when the admin turned AI on and the provider is configured. */
  isEnabled(): boolean;
  info(): AiProviderInfo;
  /** Single-shot completion (classification, summarization, insights). */
  complete(options: AiCompleteOptions): Promise<AiCompletionResult>;
  /** Agentic completion: runs the tool-use loop until a final answer. */
  completeWithTools(options: AiCompleteWithToolsOptions): Promise<AiCompletionResult>;
  /** Vision completion: one image + a prompt (e.g. receipt extraction). */
  completeWithImage(options: AiCompleteWithImageOptions): Promise<AiCompletionResult>;
}

export const AI_PROVIDER = Symbol("IAiProvider");
