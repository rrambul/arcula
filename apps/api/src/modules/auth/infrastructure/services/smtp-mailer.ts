import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createTransport, type Transporter } from "nodemailer";
import type { IMailer, MailMessage } from "../../application/ports/mailer.interface";

export const DEFAULT_MAIL_FROM = "Arcula <no-reply@localhost>";

/**
 * Sends mail through the SMTP server in `SMTP_URL` (for example
 * `smtps://user:pass@smtp.example.com:465`). Without it the mailer is off and
 * nothing leaves the server: password resets then go through the admin.
 */
@Injectable()
export class SmtpMailer implements IMailer {
  readonly enabled: boolean;
  private readonly transport: Transporter | null;
  private readonly from: string;

  constructor(config: ConfigService) {
    const url = config.get<string>("SMTP_URL")?.trim();
    this.transport = url ? createTransport(url) : null;
    this.enabled = this.transport !== null;
    this.from = config.get<string>("MAIL_FROM")?.trim() || DEFAULT_MAIL_FROM;
  }

  async send(message: MailMessage): Promise<void> {
    if (!this.transport) throw new Error("SMTP is not configured");
    await this.transport.sendMail({ from: this.from, ...message });
  }
}
