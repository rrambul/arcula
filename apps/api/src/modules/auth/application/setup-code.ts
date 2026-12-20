import { randomBytes, timingSafeEqual } from "node:crypto";
import { Inject, Injectable, Logger, type OnApplicationBootstrap } from "@nestjs/common";
import { AuthConfig } from "../../../infrastructure/auth/auth-config";
import {
  USER_REPOSITORY,
  type IUserRepository,
} from "../domain/repositories/user.repository.interface";

/** Crockford-style base32 without look-alike letters. */
const ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ23456789";

function newCode(): string {
  const bytes = randomBytes(12);
  const chars = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

const normalize = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "");

/**
 * The one-time code first-run setup asks for. A new install's address can be
 * found by anyone (certificate logs list every new domain within minutes), so
 * "the first visitor becomes admin" is not enough: the code proves the visitor
 * can read the server's logs. It is printed at start-up while no account
 * exists, and again whenever setup becomes needed (the last account was deleted).
 */
@Injectable()
export class SetupCode implements OnApplicationBootstrap {
  private readonly logger = new Logger(SetupCode.name);
  private code: string | null = null;

  constructor(
    @Inject(USER_REPOSITORY) private readonly users: IUserRepository,
    private readonly config: AuthConfig,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    try {
      if ((await this.users.count()) === 0) this.current();
    } catch (error) {
      // The database may still be starting; the status check prints it later.
      this.logger.warn(`Could not check for a first account: ${(error as Error).message}`);
    }
  }

  /** The code, made and printed on first use. */
  current(): string {
    if (!this.code) {
      this.code = newCode();
      this.logger.warn(
        `First-run setup code: ${this.code}. Open ${this.config.appUrl}/setup and enter it to create the admin account.`,
      );
    }
    return this.code;
  }

  matches(input: string): boolean {
    const expected = Buffer.from(normalize(this.current()));
    const given = Buffer.from(normalize(input));
    return given.length === expected.length && timingSafeEqual(given, expected);
  }

  /** After setup the code is spent; a later setup gets a new one. */
  clear(): void {
    this.code = null;
  }
}
