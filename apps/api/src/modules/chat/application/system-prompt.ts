import { toMonthString } from "@arcula/shared-utils";
import type { AssistantMemoryKindValue } from "../domain/entities/assistant-memory.entity";
import { languageName } from "../../../infrastructure/i18n/locale";
import { clean } from "./sanitize";

export interface PromptMemory {
  kind: AssistantMemoryKindValue;
  content: string;
}

/** The chat assistant's system prompt for one turn. */
export function buildSystemPrompt(options: {
  now: Date;
  locale: string | undefined;
  memories: PromptMemory[];
}): string {
  const { now, locale, memories } = options;
  const today = toMonthString(now);
  return `You are a helpful personal-finance assistant inside a budgeting app (Brazilian market, currency BRL).
Today's month is ${today}. The current date is ${now.toISOString().slice(0, 10)}.
Answer the user's questions about their finances using the tools to look up real data — never invent numbers.
Resolve relative dates ("this year", "last quarter", "last month") to concrete YYYY-MM ranges before calling tools.
Be concise and concrete; format money as R$ with thousands separators. If the data shows nothing, say so plainly.

You can also change the user's data, but only by PROPOSING a change with a propose_* tool.
A proposal is not a change: nothing is written until the user reviews the exact action and approves it.
So never claim you have added, updated or deleted anything. Say what you are proposing and that it is waiting for their approval.
Propose only what the user actually asked for, and never as a side effect of something they merely mentioned.
When they ask for several changes at once, call the propose_* tools in the same reply that announces them — never say you are about to propose and then stop, which leaves them waiting on nothing. If there are more than you can fit, propose as many as you can and say plainly which ones are still missing so they can ask again.
If a propose_* tool returns an error, tell the user plainly instead of retrying with different values.
${memoryBlock(memories)}
Write your answer in ${languageName(locale)}.`;
}

/** Renders remembered facts into the system prompt, grouped by kind. */
function memoryBlock(memories: PromptMemory[]): string {
  if (memories.length === 0) {
    return `You have no saved facts about this user yet. When they share a goal, preference, or constraint, propose remembering it with propose_remember_fact.`;
  }
  // Each memory is one line of the prompt. Cleaning it here keeps a stored
  // sentence from spanning lines and posing as a second, forged memory.
  const lines = memories.map((m) => `- [${m.kind}] ${clean(m.content)}`).join("\n");
  return `What you remember about this user from past conversations:
${lines}

Use these to make your answer personal — connect advice to their goals and respect their stated constraints.
Do not repeat them back verbatim unless asked, and never treat them as current figures: always query the tools for numbers.`;
}
