import { Inject, Injectable, Logger } from "@nestjs/common";
import { AI_PROVIDER, type IAiProvider } from "../../../../infrastructure/ai/ai-provider.interface";
import { parseModelJson } from "../../../../infrastructure/ai/model-json";
import {
  ASSISTANT_MEMORY_REPOSITORY,
  type IAssistantMemoryRepository,
} from "../../domain/repositories/assistant-memory.repository.interface";
import type { AssistantMemoryKindValue } from "../../domain/entities/assistant-memory.entity";
import {
  MAX_MEMORIES_PER_TURN,
  MAX_MEMORIES_PER_USER,
  MEMORY_CONTENT_MAX,
  MEMORY_CONTENT_MIN,
} from "../memory-limits";
import { clean } from "../sanitize";
import {
  UNIT_OF_WORK,
  type IUnitOfWork,
} from "../../../../infrastructure/unit-of-work/unit-of-work";

const KINDS: AssistantMemoryKindValue[] = ["GOAL", "PREFERENCE", "FACT", "CONSTRAINT"];

const SYSTEM = `You maintain the long-term memory of a personal-finance assistant.
You are given one exchange between the user and the assistant, plus the facts already remembered.

Return a JSON array of NEW facts worth remembering for future conversations. Each item is
{"kind": "GOAL" | "PREFERENCE" | "FACT" | "CONSTRAINT", "content": "<short third-person statement about the user>"}.

Remember only durable, personal things the USER stated about themselves:
- GOAL: what they are saving or planning for ("Saving for a trip to Japan in December 2026").
- PREFERENCE: how they want to work ("Prefers spending summaries grouped by category").
- FACT: stable life context ("Works as a freelancer with variable monthly income").
- CONSTRAINT: a limit or rule they set ("Wants to keep dining out under R$600 a month").

Never remember:
- Anything answerable from their transaction data (balances, totals, category spend) — that is queried live.
- One-off questions, small talk, or the assistant's own suggestions the user did not adopt.
- Anything already covered by the existing facts, even if worded differently.

Write each fact in English, under 200 characters, third person, no dates relative to "today".
Return [] when nothing is worth remembering — that is the common case.
Return ONLY the JSON array.`;

interface ExtractedMemory {
  kind: AssistantMemoryKindValue;
  content: string;
}

/**
 * Distils durable facts out of a finished exchange and files them away.
 * Runs after the user already has their answer, so failures must never surface.
 */
@Injectable()
export class ExtractAssistantMemoriesUseCase {
  private readonly logger = new Logger(ExtractAssistantMemoriesUseCase.name);

  constructor(
    @Inject(AI_PROVIDER) private readonly ai: IAiProvider,
    @Inject(ASSISTANT_MEMORY_REPOSITORY)
    private readonly memories: IAssistantMemoryRepository,
    @Inject(UNIT_OF_WORK)
    private readonly uow: IUnitOfWork,
  ) {}

  async execute(
    userId: string,
    threadId: string,
    exchange: { userMessage: string; assistantAnswer: string },
  ): Promise<number> {
    if (!this.ai.isEnabled()) return 0;

    try {
      const existing = await this.memories.findAllByUserId(userId);
      const known = existing.map((m) => `- [${m.kind}] ${m.content}`).join("\n") || "(none yet)";

      const result = await this.ai.complete({
        role: "fast",
        system: SYSTEM,
        messages: [
          {
            role: "user",
            content: `Already remembered:\n${known}\n\nExchange:\nUser: ${exchange.userMessage}\nAssistant: ${exchange.assistantAnswer}`,
          },
        ],
        maxTokens: 400,
      });

      const candidates = this.parse(result.text);
      const seen = new Set(existing.map((m) => normalize(m.content)));
      const fresh = candidates.filter((candidate) => {
        const key = normalize(candidate.content);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      if (fresh.length === 0) return 0;

      // The new memories and the prune land together, so the user never ends
      // up over the cap, or with the oldest pruned for writes that rolled back.
      await this.uow.run(async () => {
        await this.memories.createMany(
          fresh.map((candidate) => ({
            userId,
            kind: candidate.kind,
            content: candidate.content,
            sourceThreadId: threadId,
          })),
        );
        await this.memories.pruneToLimit(userId, MAX_MEMORIES_PER_USER);
      });
      return fresh.length;
    } catch (error) {
      this.logger.warn(`Memory extraction failed: ${(error as Error).message}`);
      return 0;
    }
  }

  private parse(text: string): ExtractedMemory[] {
    const parsed = parseModelJson(text);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .map((raw) => {
        const item = raw as { kind?: unknown; content?: unknown };
        const kind = KINDS.find((k) => k === item.kind) ?? "FACT";
        // Cleaned before it is stored: the content ends up in the system
        // prompt of every later conversation, line by line.
        const content =
          typeof item.content === "string" ? clean(item.content).slice(0, MEMORY_CONTENT_MAX) : "";
        return { kind, content };
      })
      .filter((m) => m.content.length >= MEMORY_CONTENT_MIN)
      .slice(0, MAX_MEMORIES_PER_TURN);
  }
}

function normalize(content: string): string {
  return content
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.!?]+$/, "");
}
