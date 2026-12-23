export interface RefreshTokenRecord {
  id: string;
  userId: string;
  familyId: string;
  expiresAt: Date;
  revokedAt: Date | null;
  userAgent: string | null;
  createdAt: Date;
}

export interface NewRefreshToken {
  userId: string;
  tokenHash: string;
  familyId: string;
  expiresAt: Date;
  userAgent: string | null;
}

export interface IRefreshTokenRepository {
  create(data: NewRefreshToken): Promise<RefreshTokenRecord>;
  findByHash(tokenHash: string): Promise<RefreshTokenRecord | null>;
  /** Revokes the token if it is still active. False when another request revoked it first. */
  revokeIfActive(id: string, at: Date): Promise<boolean>;
  revokeFamily(familyId: string, at: Date): Promise<void>;
  /**
   * True while the session still has a token that is neither revoked nor
   * expired. A rotation revokes one token and stores the next; every other
   * revocation (sign-out, password change, disabling the user) revokes the
   * whole family.
   */
  hasActiveToken(familyId: string, now: Date): Promise<boolean>;
  /**
   * Holds a lock on one session family until the open unit of work ends, so a
   * rotation and a sign-out of the same session happen one after the other.
   * Any spelling of the UUID takes the same lock (upper and lower case).
   */
  lockFamily(familyId: string): Promise<void>;
  /**
   * `lockFamily` for every session of the user that still has an unrevoked
   * token, except `exceptFamilyId` when given, always in the same order (so
   * two of these never wait on each other). Call it before writing the user's
   * row: a revocation of one session holds its family's lock while it does.
   */
  lockUserFamilies(userId: string, exceptFamilyId?: string): Promise<void>;
  /** Revokes one of the user's sessions. False when the user has no active session with that id. */
  revokeUserFamily(userId: string, familyId: string, at: Date): Promise<boolean>;
  /** Signs the user out everywhere, except the session `exceptFamilyId` when given. */
  revokeAllForUser(userId: string, at: Date, exceptFamilyId?: string): Promise<void>;
  /** The user's tokens that are neither revoked nor expired: one per signed-in session. */
  listActive(userId: string, now: Date): Promise<RefreshTokenRecord[]>;
  /** Removes tokens that expired or were revoked before `before`. Returns how many. */
  purge(before: Date): Promise<number>;
}

export const REFRESH_TOKEN_REPOSITORY = Symbol("IRefreshTokenRepository");
