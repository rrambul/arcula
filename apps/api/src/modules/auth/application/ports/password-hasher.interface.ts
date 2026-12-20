export interface IPasswordHasher {
  hash(password: string): Promise<string>;
  /** False for a wrong password or a malformed hash; never throws for either. */
  verify(passwordHash: string, password: string): Promise<boolean>;
}

export const PASSWORD_HASHER = Symbol("IPasswordHasher");
