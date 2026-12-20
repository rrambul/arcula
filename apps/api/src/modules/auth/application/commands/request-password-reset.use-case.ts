import { Inject, Injectable, Logger } from "@nestjs/common";
import type { AppLocale } from "../../../../shared/domain/locale";
import {
  USER_REPOSITORY,
  type IUserRepository,
} from "../../domain/repositories/user.repository.interface";
import { MAILER, type IMailer } from "../ports/mailer.interface";
import { EMAILED_RESET_TTL_MS, ResetLinks } from "../reset-links";
import { resetEmail } from "../reset-email";

/**
 * Mails a reset link when the email has an account and SMTP is set. The answer
 * is the same in every case, and it comes before any lookup or mail, so
 * neither its content nor its timing tells which emails have accounts.
 */
@Injectable()
export class RequestPasswordResetUseCase {
  private readonly logger = new Logger(RequestPasswordResetUseCase.name);

  constructor(
    @Inject(USER_REPOSITORY) private readonly users: IUserRepository,
    @Inject(MAILER) private readonly mailer: IMailer,
    private readonly links: ResetLinks,
  ) {}

  /** Starts the work and returns at once; `sent` settles when it is done (for tests). */
  execute(email: string, locale: AppLocale): { sent: Promise<void> } {
    const sent = this.mailer.enabled ? this.send(email, locale) : Promise.resolve();
    return { sent };
  }

  private async send(email: string, locale: AppLocale): Promise<void> {
    try {
      const user = await this.users.findByEmail(email);
      if (!user || user.isDisabled) return;
      const link = await this.links.create(user.id, EMAILED_RESET_TTL_MS);
      await this.mailer.send({ to: user.email, ...resetEmail(link.url, locale) });
    } catch (error) {
      // Nobody waits for this: log it, and never let it become an unhandled rejection.
      this.logger.error(`Could not send a reset email: ${(error as Error).message}`);
    }
  }
}
