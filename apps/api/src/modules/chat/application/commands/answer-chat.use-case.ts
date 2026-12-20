import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { ChatMessageInput } from "@arcula/shared-validators";
import { GetMonthlySummaryUseCase } from "../../../summary/application/queries/get-monthly-summary.use-case";
import {
  AI_PROVIDER,
  type IAiProvider,
  type AiToolDefinition,
  type AiStopReason,
} from "../../../../infrastructure/ai/ai-provider.interface";
import {
  CHAT_THREAD_REPOSITORY,
  type IChatThreadRepository,
} from "../../domain/repositories/chat-thread.repository.interface";
import {
  ASSISTANT_MEMORY_REPOSITORY,
  type IAssistantMemoryRepository,
} from "../../domain/repositories/assistant-memory.repository.interface";
import type { ChatMessageEntity } from "../../domain/entities/chat-thread.entity";
import { ExtractAssistantMemoriesUseCase } from "./extract-assistant-memories.use-case";
import { ProposalService, toProposedActionDto } from "../proposals/proposal.service";
import { allActions } from "../proposals/action-registry";
import { ProposalError } from "../proposals/proposal-types";
import { CHAT_READ_DAO, type IChatReadDao } from "../daos/chat-read.dao.interface";
import { ChatReadTools, READ_TOOLS } from "../tools/read-tools";
import { isPortuguese } from "../../../../infrastructure/i18n/locale";
import { buildSystemPrompt } from "../system-prompt";
import { buildConversation, deriveTitle } from "../conversation";
import type { ProposedAction } from "@arcula/shared-types";

export interface ChatAnswer {
  answer: string;
  threadId: string;
  threadTitle: string;
  /** Writes the assistant wants to make. None of them has happened yet. */
  pendingActions: ProposedAction[];
}

/**
 * One propose_* tool per registered write. They are generated from the registry
 * so a new action cannot be added without the model learning about it, and —
 * critically — none of them accepts a summary or preview argument. The text the
 * user approves is rendered server-side from the resolved payload, so the model
 * cannot describe one write while queueing another.
 *
 * Remembering a fact is one of these writes: the read tools (READ_TOOLS) never touch
 * the database, so nothing the model can call on its own persists anything.
 */
const PROPOSAL_TOOLS: AiToolDefinition[] = allActions().map((action) => ({
  name: `propose_${action.kind}`,
  description: action.description,
  inputSchema: action.inputSchema,
}));

const ALL_TOOLS: AiToolDefinition[] = [...READ_TOOLS, ...PROPOSAL_TOOLS];

const PROPOSAL_TOOL_PREFIX = "propose_";

@Injectable()
export class AnswerChatUseCase {
  private readonly readTools: ChatReadTools;

  constructor(
    @Inject(CHAT_READ_DAO) reads: IChatReadDao,
    monthlySummary: GetMonthlySummaryUseCase,
    @Inject(AI_PROVIDER) private readonly ai: IAiProvider,
    @Inject(CHAT_THREAD_REPOSITORY) private readonly threads: IChatThreadRepository,
    @Inject(ASSISTANT_MEMORY_REPOSITORY) private readonly memories: IAssistantMemoryRepository,
    private readonly extractMemories: ExtractAssistantMemoriesUseCase,
    private readonly proposals: ProposalService,
  ) {
    this.readTools = new ChatReadTools(reads, monthlySummary);
  }

  async execute(
    userId: string,
    messages: ChatMessageInput[],
    locale?: string,
    threadId?: string,
  ): Promise<ChatAnswer> {
    if (!this.ai.isEnabled()) {
      return {
        answer: isPortuguese(locale)
          ? "O assistente de IA não está disponível no momento."
          : "The AI assistant is not available right now.",
        threadId: threadId ?? "",
        threadTitle: "",
        pendingActions: [],
      };
    }

    const thread = await this.resolveThread(userId, threadId, messages);
    const { modelMessages, newUserMessages } = buildConversation(
      thread.stored,
      messages,
      thread.isNew,
    );
    const lastUserMessage =
      [...modelMessages].reverse().find((m) => m.role === "user")?.content ?? "";

    const remembered = await this.memories.findAllByUserId(userId);
    const system = buildSystemPrompt({
      now: new Date(),
      locale,
      memories: remembered.map((m) => ({ kind: m.kind, content: m.content })),
    });

    const proposedThisTurn: string[] = [];
    const result = await this.ai.completeWithTools({
      role: "smart",
      system,
      messages: modelMessages,
      tools: ALL_TOOLS,
      executeTool: (name, input) =>
        this.runTool(userId, thread.id, name, input, locale, proposedThisTurn),
      // A batch of proposals is expensive in output tokens — every propose_*
      // call carries its full payload. At 1024 the model ran out of room mid-
      // batch and the turn came back as a bare "now I'll propose…", so the
      // budget has to fit the reads it does plus the writes it queues.
      maxTokens: 4096,
      maxIterations: 10,
    });

    const answer = this.composeAnswer(result, proposedThisTurn.length, locale);
    await this.persistExchange(userId, thread.id, newUserMessages, answer);

    // Memory is written into the system prompt of every later conversation, so a
    // turn that produced a write proposal is exactly the turn not to learn from:
    // it is the one an injected instruction would be steering.
    if (proposedThisTurn.length === 0) {
      // The user already has their answer; distilling memories must not hold up the response.
      void this.extractMemories.execute(userId, thread.id, {
        userMessage: lastUserMessage,
        assistantAnswer: answer,
      });
    }

    const pending = await this.proposals.listPending(userId, thread.id);

    return {
      answer,
      threadId: thread.id,
      threadTitle: thread.title,
      pendingActions: pending.map(toProposedActionDto),
    };
  }

  /**
   * The model's text, unless the turn ended as a fragment. A truncated or
   * iteration-capped turn typically ends on "now I'll propose all of them:" —
   * saying that and nothing else reads as a promise the app never keeps, and
   * the user retries forever. So a fragment always gets a closing line stating
   * what actually happened: what is waiting for approval, or that the request
   * needs to be split up.
   */
  private composeAnswer(
    result: { text: string; stopReason?: AiStopReason },
    proposedCount: number,
    locale?: string,
  ): string {
    const text = result.text.trim();
    const stopReason = result.stopReason ?? "complete";
    if (stopReason === "complete") return text;

    const pt = isPortuguese(locale);
    let closing: string;
    if (proposedCount > 0) {
      closing = pt
        ? `Deixei ${proposedCount} alteração(ões) aguardando sua confirmação abaixo. Se faltou alguma, é só pedir de novo.`
        : `${proposedCount} change(s) are waiting for your confirmation below. If any are missing, just ask again.`;
    } else {
      closing = pt
        ? "Não consegui montar todas as alterações de uma vez — nada foi proposto. Peça em partes (algumas por vez) que eu proponho cada uma."
        : "I couldn't put all of those changes together in one go — nothing was proposed. Ask for them in smaller batches and I'll propose each one.";
    }

    return text ? `${text}\n\n${closing}` : closing;
  }

  private async resolveThread(
    userId: string,
    threadId: string | undefined,
    messages: ChatMessageInput[],
  ): Promise<{ id: string; title: string; isNew: boolean; stored: ChatMessageEntity[] }> {
    if (threadId) {
      const existing = await this.threads.findByIdWithMessages(threadId, userId);
      if (!existing) throw new NotFoundException("Conversation not found");
      return { id: existing.id, title: existing.title, isNew: false, stored: existing.messages };
    }
    const firstUserMessage = messages.find((m) => m.role === "user")?.content ?? "New conversation";
    const created = await this.threads.create({ userId, title: deriveTitle(firstUserMessage) });
    return { id: created.id, title: created.title, isNew: true, stored: [] };
  }

  /** Saves this turn: the user's new question(s) and the answer. Earlier turns are already on file. */
  private async persistExchange(
    userId: string,
    threadId: string,
    newUserMessages: ChatMessageInput[],
    answer: string,
  ): Promise<void> {
    await this.threads.appendMessages({
      userId,
      threadId,
      messages: [
        ...newUserMessages.map((m) => ({ role: "USER" as const, content: m.content })),
        { role: "ASSISTANT" as const, content: answer },
      ],
    });
  }

  private async runTool(
    userId: string,
    threadId: string,
    name: string,
    input: Record<string, unknown>,
    locale: string | undefined,
    proposedThisTurn: string[],
  ): Promise<string> {
    if (name.startsWith(PROPOSAL_TOOL_PREFIX)) {
      return this.runProposalTool(userId, threadId, name, input, locale, proposedThisTurn);
    }
    // Anything else is a read tool, or "unknown tool" — never a write.
    return this.readTools.run(userId, name, input);
  }

  /**
   * Records a write for the user to approve. It deliberately performs no write
   * of its own, and returns wording that keeps the model from telling the user
   * the change is done.
   */
  private async runProposalTool(
    userId: string,
    threadId: string,
    name: string,
    input: Record<string, unknown>,
    locale: string | undefined,
    proposedThisTurn: string[],
  ): Promise<string> {
    const kind = name.slice(PROPOSAL_TOOL_PREFIX.length);
    try {
      const { id, summary } = await this.proposals.propose(
        userId,
        threadId,
        kind,
        input,
        locale ?? "pt-BR",
      );
      proposedThisTurn.push(id);
      return JSON.stringify({
        proposed: true,
        summary,
        note: "Nothing has been written. The user must approve this in the app before it takes effect. Tell them what you proposed and that it is waiting for their confirmation.",
      });
    } catch (error) {
      if (error instanceof ProposalError) return `Error: ${error.message}`;
      throw error;
    }
  }
}
