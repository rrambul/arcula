/**
 * Thrown by an entity method that refuses a change its rules forbid (ADR 0007):
 * confirming a purchase that is already confirmed, marking a parcela of a
 * planned purchase paid. The domain throws it without knowing about HTTP;
 * `AllExceptionsFilter` answers it as 400 Bad Request with this message, the
 * same answer the use cases gave when they checked the rules themselves.
 */
export class DomainRuleViolation extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainRuleViolation";
  }
}
