import { Inject, Injectable, Logger } from "@nestjs/common";
import type { CreateFeedbackInput } from "@arcula/shared-validators";
import {
  FEEDBACK_REPOSITORY,
  type IFeedbackRepository,
} from "../../domain/repositories/feedback.repository.interface";

@Injectable()
export class CreateFeedbackUseCase {
  private readonly logger = new Logger(CreateFeedbackUseCase.name);

  constructor(
    @Inject(FEEDBACK_REPOSITORY)
    private readonly feedbackRepo: IFeedbackRepository,
  ) {}

  async execute(userId: string, input: CreateFeedbackInput) {
    const feedback = await this.feedbackRepo.create({
      userId,
      type: input.type,
      message: input.message,
      pageUrl: input.pageUrl ?? null,
      appVersion: input.appVersion ?? null,
      userAgent: input.userAgent ?? null,
    });

    // Optional instant notification — never block or fail the submission on it.
    void this.notify(userId, input);

    return feedback.toPlain();
  }

  private async notify(userId: string, input: CreateFeedbackInput): Promise<void> {
    const url = process.env.FEEDBACK_WEBHOOK_URL;
    if (!url) return;

    // Same payload satisfies both Discord (`content`) and Slack (`text`); each
    // ignores the key it doesn't recognize.
    const content = buildWebhookContent(userId, input);

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // `allowed_mentions` makes Discord render @everyone/@here/<@id> as
        // plain text; Slack ignores the key.
        body: JSON.stringify({ content, text: content, allowed_mentions: { parse: [] } }),
      });
      if (!res.ok) {
        this.logger.warn(`Feedback webhook returned ${res.status}`);
      }
    } catch (err) {
      this.logger.warn(
        `Feedback webhook failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}

/**
 * Renders the notification text. The user's message is untrusted: it goes
 * inside a fenced code block (with backticks stripped so it can't close the
 * fence) so markdown, links and mentions in it stay inert.
 */
export function buildWebhookContent(userId: string, input: CreateFeedbackInput): string {
  const context = [input.pageUrl, input.appVersion]
    .filter(Boolean)
    .map((part) => neutralize(String(part)))
    .join(" · ");
  const message = input.message.replace(/`/g, "");
  return `🟢 *${input.type}* from \`${neutralize(userId)}\`\n\`\`\`\n${message}\n\`\`\`${context ? `\n_${context}_` : ""}`;
}

function neutralize(value: string): string {
  return value.replace(/[`\r\n]/g, " ");
}
