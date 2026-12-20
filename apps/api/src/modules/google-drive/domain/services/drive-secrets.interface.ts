/**
 * The OAuth `state` that ties Google's redirect back to the user who started
 * it. Refresh-token encryption stays inside the repository and is not part of
 * this port.
 */
export interface IDriveSecrets {
  /** False when GOOGLE_TOKEN_ENCRYPTION_KEY is not set. */
  isConfigured(): boolean;
  createState(userId: string, now: Date): string;
  /** True only for a state made for `userId` that has not expired. */
  verifyState(state: string, userId: string, now: Date): boolean;
}

export const DRIVE_SECRETS = Symbol("IDriveSecrets");
