import { Injectable } from "@nestjs/common";
import { hash, verify } from "@node-rs/argon2";
import type { IPasswordHasher } from "../../application/ports/password-hasher.interface";

/**
 * argon2id with the library's defaults (19 MiB memory, 2 passes, 1 lane): the
 * OWASP minimum, light enough for a Raspberry Pi. The PHC string stores the
 * parameters, so raising them later still verifies old hashes.
 */
/**
 * At most this many hashes run at once; the rest wait their turn. Each one
 * takes ~19 MiB and tens of milliseconds, so a burst of sign-in attempts must
 * not take the whole machine (or every thread of the event loop's pool).
 */
export const MAX_CONCURRENT_HASHES = 2;

@Injectable()
export class Argon2PasswordHasher implements IPasswordHasher {
  private running = 0;
  private readonly waiting: (() => void)[] = [];

  hash(password: string): Promise<string> {
    return this.limit(() => hash(password));
  }

  async verify(passwordHash: string, password: string): Promise<boolean> {
    try {
      return await this.limit(() => verify(passwordHash, password));
    } catch {
      return false;
    }
  }

  private async limit<T>(work: () => Promise<T>): Promise<T> {
    if (this.running >= MAX_CONCURRENT_HASHES) {
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    }
    this.running++;
    try {
      return await work();
    } finally {
      this.running--;
      this.waiting.shift()?.();
    }
  }
}
