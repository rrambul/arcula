import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  USER_REPOSITORY,
  type IUserRepository,
} from "../../domain/repositories/user.repository.interface";
import { DeleteAccountUseCase } from "../../../profile/application/commands/delete-account.use-case";

/**
 * The admin deletes another user's account and all its data, exactly as the
 * user's own "delete my account" does. The admin's own account is deleted
 * from Settings, where the last-admin rule applies.
 */
@Injectable()
export class DeleteUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: IUserRepository,
    private readonly deleteAccount: DeleteAccountUseCase,
  ) {}

  async execute(adminId: string, targetId: string): Promise<void> {
    if (adminId === targetId) {
      throw new BadRequestException("Delete your own account from Settings > Danger zone.");
    }
    if (!(await this.users.findById(targetId))) {
      throw new NotFoundException("User not found");
    }
    await this.deleteAccount.execute(targetId);
  }
}
