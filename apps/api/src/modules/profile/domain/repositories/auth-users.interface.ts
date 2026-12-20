/** The sign-in accounts, kept outside the database (Supabase Auth). */
export interface IAuthUsers {
  /** Deletes the login. A login that is already gone counts as deleted. Throws when the provider refuses. */
  delete(userId: string): Promise<void>;
}

export const AUTH_USERS = Symbol("IAuthUsers");
