import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
} from "@nestjs/common";
import { SignupMode, UserRole } from "@arcula/shared-types";
import type { SignupInput } from "@arcula/shared-validators";
import {
  UNIT_OF_WORK,
  type IUnitOfWork,
} from "../../../../infrastructure/unit-of-work/unit-of-work";
import { EmailTakenError } from "../../domain/errors";
import {
  USER_REPOSITORY,
  type IUserRepository,
} from "../../domain/repositories/user.repository.interface";
import {
  INVITE_REPOSITORY,
  type IInviteRepository,
} from "../../domain/repositories/invite.repository.interface";
import {
  INSTANCE_SETTINGS_REPOSITORY,
  type IInstanceSettingsRepository,
} from "../../domain/repositories/instance-settings.repository.interface";
import { PASSWORD_HASHER, type IPasswordHasher } from "../ports/password-hasher.interface";
import { SessionIssuer, type IssuedSession } from "../session-issuer";
import { hashToken } from "../tokens";

/**
 * Creates an account with an invite, or without one when the admin opened
 * sign-up. The invite is used up in the same unit of work that creates the
 * account, so a failed sign-up (email taken) leaves the invite valid.
 */
@Injectable()
export class SignupUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: IUserRepository,
    @Inject(INVITE_REPOSITORY) private readonly invites: IInviteRepository,
    @Inject(INSTANCE_SETTINGS_REPOSITORY) private readonly settings: IInstanceSettingsRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: IPasswordHasher,
    @Inject(UNIT_OF_WORK) private readonly uow: IUnitOfWork,
    private readonly sessions: SessionIssuer,
  ) {}

  async execute(input: SignupInput, userAgent: string | null): Promise<IssuedSession> {
    // Refuse a bad invite (or closed sign-up) before hashing: a request that
    // cannot succeed must not cost the server an argon2 run.
    await this.assertCanSignUp(input.inviteToken);
    // Hashing takes tens of milliseconds: keep it out of the transaction.
    const passwordHash = await this.hasher.hash(input.password);

    const user = await this.uow.run(async () => {
      let role = UserRole.MEMBER;
      if (input.inviteToken) {
        const invite = await this.invites.consume(hashToken(input.inviteToken), new Date());
        if (!invite) {
          throw new BadRequestException("This invite link is not valid or has expired.");
        }
        if (invite.email && invite.email !== input.email) {
          throw new BadRequestException("This invite is for a different email address.");
        }
        role = invite.role;
      } else if ((await this.settings.get()).signupMode !== SignupMode.OPEN) {
        throw new ForbiddenException("You need an invite link to sign up.");
      }

      try {
        return await this.users.create({
          email: input.email,
          passwordHash,
          role,
          displayName: input.displayName,
        });
      } catch (error) {
        if (error instanceof EmailTakenError) {
          throw new ConflictException("An account with this email already exists.");
        }
        throw error;
      }
    });

    return this.sessions.issue(user, userAgent);
  }

  private async assertCanSignUp(inviteToken: string | undefined): Promise<void> {
    if (inviteToken) {
      if (!(await this.invites.isUsable(hashToken(inviteToken), new Date()))) {
        throw new BadRequestException("This invite link is not valid or has expired.");
      }
    } else if ((await this.settings.get()).signupMode !== SignupMode.OPEN) {
      throw new ForbiddenException("You need an invite link to sign up.");
    }
  }
}
