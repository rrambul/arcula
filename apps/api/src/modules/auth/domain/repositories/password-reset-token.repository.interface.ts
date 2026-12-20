export interface IPasswordResetTokenRepository {
  create(data: { userId: string; tokenHash: string; expiresAt: Date }): Promise<void>;
  /**
   * Marks the token used and returns its user id, in one conditional update:
   * two requests with the same token never both succeed. Null for an unknown,
   * used or expired token.
   */
  consume(tokenHash: string, now: Date): Promise<string | null>;
  /** Removes tokens that expired before `before`. Returns how many. */
  purge(before: Date): Promise<number>;
}

export const PASSWORD_RESET_TOKEN_REPOSITORY = Symbol("IPasswordResetTokenRepository");
