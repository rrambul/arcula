export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

/** Outgoing email. Off unless the admin configured SMTP. */
export interface IMailer {
  readonly enabled: boolean;
  /** Throws when the server refuses the message. Call only when `enabled`. */
  send(message: MailMessage): Promise<void>;
}

export const MAILER = Symbol("IMailer");
