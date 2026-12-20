/** The sign-in accounts (`users`). Deleting one deletes its profile and every row the user owns. */
export interface IAuthUsers {
  /**
   * True when the user is the only active admin and other users remain: the
   * install would be left with nobody who can manage it.
   */
  isLastAdminWithOthers(userId: string): Promise<boolean>;
  /** Holds the install-wide administration lock until the open unit of work ends. */
  lockAdministration(): Promise<void>;
  /** Deletes the login and, by cascade, everything the user owns. A login already gone is not an error. */
  delete(userId: string): Promise<void>;
}

export const AUTH_USERS = Symbol("IAuthUsers");
