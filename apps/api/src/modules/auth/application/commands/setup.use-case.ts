import { ConflictException, ForbiddenException, Inject, Injectable } from "@nestjs/common";
import type { SetupInput } from "@arcula/shared-validators";
import {
  USER_REPOSITORY,
  type IUserRepository,
} from "../../domain/repositories/user.repository.interface";
import { PASSWORD_HASHER, type IPasswordHasher } from "../ports/password-hasher.interface";
import { SessionIssuer, type IssuedSession } from "../session-issuer";
import { SetupCode } from "../setup-code";

/** Creates the first account on a new install. It is the admin, and it is signed in at once. */
@Injectable()
export class SetupUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: IUserRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: IPasswordHasher,
    private readonly sessions: SessionIssuer,
    private readonly setupCode: SetupCode,
  ) {}

  async execute(input: SetupInput, userAgent: string | null): Promise<IssuedSession> {
    // Before hashing: a wrong code costs the server nothing.
    if (!this.setupCode.matches(input.setupCode)) {
      throw new ForbiddenException(
        "The setup code is not right. It is in the API log: docker compose logs api",
      );
    }
    const passwordHash = await this.hasher.hash(input.password);
    const admin = await this.users.createFirstAdmin({
      email: input.email,
      passwordHash,
      displayName: input.displayName,
    });
    if (!admin) {
      throw new ConflictException("This install is already set up. Sign in instead.");
    }
    this.setupCode.clear();
    return this.sessions.issue(admin, userAgent);
  }
}
