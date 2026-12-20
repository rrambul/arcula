import { Injectable } from "@nestjs/common";
import { hash, verify } from "@node-rs/argon2";
import type { IPasswordHasher } from "../../application/ports/password-hasher.interface";

/**
 * argon2id with the library's defaults (19 MiB memory, 2 passes, 1 lane): the
 * OWASP minimum, light enough for a Raspberry Pi. The PHC string stores the
 * parameters, so raising them later still verifies old hashes.
 */
@Injectable()
export class Argon2PasswordHasher implements IPasswordHasher {
  hash(password: string): Promise<string> {
    return hash(password);
  }

  async verify(passwordHash: string, password: string): Promise<boolean> {
    try {
      return await verify(passwordHash, password);
    } catch {
      return false;
    }
  }
}
