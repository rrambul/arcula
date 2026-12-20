import type { ProposedActionField } from "@arcula/shared-types";
import type { IProposalLookupDao } from "../daos/proposal-lookup.dao.interface";
import type { CreateTransactionUseCase } from "../../../transactions/application/commands/create-transaction.use-case";
import type { UpdateTransactionUseCase } from "../../../transactions/application/commands/update-transaction.use-case";
import type { DeleteTransactionUseCase } from "../../../transactions/application/commands/delete-transaction.use-case";
import type { CreateCategoryUseCase } from "../../../categories/application/commands/create-category.use-case";
import type { CreateFundUseCase } from "../../../funds/application/commands/create-fund.use-case";
import type { CreatePurchaseWishlistItemUseCase } from "../../../purchase-wishlist/application/commands/create-purchase-wishlist-item.use-case";
import type { IAssistantMemoryRepository } from "../../domain/repositories/assistant-memory.repository.interface";

/** Injection token for the one `ActionDeps` bundle the chat module assembles. */
export const ACTION_DEPS = Symbol("ActionDeps");

/** Everything an action needs to resolve, render or execute itself. */
export interface ActionDeps {
  /** Read-only lookups for resolving names to ids and rendering previews. */
  lookups: IProposalLookupDao;
  createTransaction: CreateTransactionUseCase;
  updateTransaction: UpdateTransactionUseCase;
  deleteTransaction: DeleteTransactionUseCase;
  createCategory: CreateCategoryUseCase;
  createFund: CreateFundUseCase;
  createWishlistItem: CreatePurchaseWishlistItemUseCase;
  memories: IAssistantMemoryRepository;
}

/** Where the proposal came from. Known to the service, not to the model. */
export interface ActionContext {
  /** The conversation the proposal was made in, if any. */
  threadId: string | null;
  /** The language of the user confirming — what a use case files a system category under. */
  locale: string;
}

/** The exact, id-resolved input that will be handed to a domain use case. */
export type ActionPayload = Record<string, unknown>;

export interface ResolvedProposal {
  payload: ActionPayload;
  /** Rows this action will write. Surfaced to the user before they approve. */
  writeCount: number;
}

export interface RenderedProposal {
  summary: string;
  fields: ProposedActionField[];
  /**
   * Locale-independent digest of the payload AND of every referenced row's
   * current state. Recomputed at confirm time: if it moved, the world changed
   * under the approval and the action is refused rather than executed.
   */
  fingerprint: string;
}

export interface ExecutionResult {
  resultId: string | null;
  affectedCount: number;
}

/**
 * One thing the assistant is allowed to propose.
 *
 * The model only ever supplies `resolve`'s raw arguments. It never authors the
 * summary or the preview — those are derived here from the resolved payload, so
 * the text the user approves cannot disagree with the write that runs.
 */
export interface ActionDefinition {
  kind: string;
  /** Tool description handed to the model. */
  description: string;
  /** JSON Schema for the tool's arguments. */
  inputSchema: Record<string, unknown>;
  /** Removes data — the UI warns harder and requires a deliberate confirm. */
  destructive: boolean;
  /**
   * Validates the model's arguments and resolves names to ids, verifying that
   * every referenced row belongs to `userId`. Throws ProposalError on bad input.
   */
  resolve(
    userId: string,
    args: Record<string, unknown>,
    deps: ActionDeps,
  ): Promise<ResolvedProposal>;
  /** Derives the user-facing preview from the payload alone. */
  render(
    userId: string,
    payload: ActionPayload,
    deps: ActionDeps,
    locale: string,
  ): Promise<RenderedProposal>;
  execute(
    userId: string,
    payload: ActionPayload,
    deps: ActionDeps,
    context: ActionContext,
  ): Promise<ExecutionResult>;
}

/** A proposal the model got wrong — surfaced back to it so it can correct itself. */
export class ProposalError extends Error {}
