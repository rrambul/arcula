import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { ResetLink } from "@arcula/shared-types";
import {
  USER_REPOSITORY,
  type IUserRepository,
} from "../../domain/repositories/user.repository.interface";
import { ADMIN_RESET_TTL_MS, ResetLinks } from "../reset-links";

/** A one-time reset link the admin passes on by hand: it works without SMTP. */
@Injectable()
export class CreateResetLinkUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: IUserRepository,
    private readonly links: ResetLinks,
  ) {}

  async execute(targetId: string): Promise<ResetLink> {
    if (!(await this.users.findById(targetId))) {
      throw new NotFoundException("User not found");
    }
    return this.links.create(targetId, ADMIN_RESET_TTL_MS);
  }
}
