import { ConflictException, Inject, Injectable } from "@nestjs/common";
import type { SetupInput } from "@arcula/shared-validators";
import {
  USER_REPOSITORY,
  type IUserRepository,
} from "../../domain/repositories/user.repository.interface";
import { PASSWORD_HASHER, type IPasswordHasher } from "../ports/password-hasher.interface";
import { SessionIssuer, type IssuedSession } from "../session-issuer";

/** Creates the first account on a new install. It is the admin, and it is signed in at once. */
@Injectable()
export class SetupUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: IUserRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: IPasswordHasher,
    private readonly sessions: SessionIssuer,
  ) {}

  async execute(input: SetupInput, userAgent: string | null): Promise<IssuedSession> {
    const passwordHash = await this.hasher.hash(input.password);
    const admin = await this.users.createFirstAdmin({
      email: input.email,
      passwordHash,
      displayName: input.displayName,
    });
    if (!admin) {
      throw new ConflictException("This install is already set up. Sign in instead.");
    }
    return this.sessions.issue(admin, userAgent);
  }
}
