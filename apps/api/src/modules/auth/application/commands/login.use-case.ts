import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import type { LoginInput } from "@arcula/shared-validators";
import {
  USER_REPOSITORY,
  type IUserRepository,
} from "../../domain/repositories/user.repository.interface";
import { PASSWORD_HASHER, type IPasswordHasher } from "../ports/password-hasher.interface";
import { SessionIssuer, type IssuedSession } from "../session-issuer";
import { LoginAttempts } from "../login-attempts";

export const WRONG_CREDENTIALS = "Wrong email or password.";

@Injectable()
export class LoginUseCase {
  /**
   * Verified when the email is unknown, so an unknown email takes as long as a
   * wrong password and the timing does not tell which emails have accounts.
   */
  private dummyHash: Promise<string> | null = null;

  constructor(
    @Inject(USER_REPOSITORY) private readonly users: IUserRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: IPasswordHasher,
    private readonly sessions: SessionIssuer,
    private readonly attempts: LoginAttempts,
  ) {}

  async execute(input: LoginInput, userAgent: string | null): Promise<IssuedSession> {
    // Checked before any hashing: a locked account costs the server nothing.
    const lockedFor = this.attempts.lockedFor(input.email);
    if (lockedFor > 0) {
      throw new HttpException(
        `Too many failed sign-ins for this account. Try again in ${Math.ceil(lockedFor / 60_000)} minutes.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const user = await this.users.findByEmail(input.email);
    const passwordHash = user?.passwordHash ?? (await this.getDummyHash());
    const passwordOk = await this.hasher.verify(passwordHash, input.password);

    // One message for both: the answer must not reveal whether the email exists.
    if (!user || !passwordOk) {
      this.attempts.recordFailure(input.email);
      throw new UnauthorizedException(WRONG_CREDENTIALS);
    }
    this.attempts.recordSuccess(input.email);
    // Only after the right password, so this reveals nothing to a stranger.
    if (user.isDisabled) {
      throw new ForbiddenException("This account is disabled. Ask your admin.");
    }
    return this.sessions.issue(user, userAgent);
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= this.hasher.hash("no account has this password").catch((error: unknown) => {
      // Not kept: the next unknown-email login tries again instead of failing forever.
      this.dummyHash = null;
      throw error;
    });
    return this.dummyHash;
  }
}
