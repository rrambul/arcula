export interface IPasswordResetTokenRepository {
  create(data: { userId: string; tokenHash: string; expiresAt: Date }): Promise<void>;
  /**
   * Marks the token used and returns its user id, in one conditional update:
   * two requests with the same token never both succeed. Null for an unknown,
   * used or expired token.
   */
  consume(tokenHash: string, now: Date): Promise<string | null>;
  /** The user id of a token that is neither used nor expired, else null. Changes nothing. */
  findUsableUserId(tokenHash: string, now: Date): Promise<string | null>;
  /** Marks every unused token of the user as used: one reset (or password change) ends all links. */
  revokeAllForUser(userId: string, at: Date): Promise<void>;
  /** Removes tokens that expired before `before`. Returns how many. */
  purge(before: Date): Promise<number>;
}

export const PASSWORD_RESET_TOKEN_REPOSITORY = Symbol("IPasswordResetTokenRepository");
